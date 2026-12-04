import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TITLE, GA_MEASUREMENT_ID } from '@/shared/constants/site';
import { initAnalytics, reportPageTitle, trackPageView } from './analytics';

// 分析只在 production 且非 mock 模式啟用
vi.mock('@/shared/constants/env', async (importOriginal) => ({ ...(await importOriginal<object>()), IS_PRODUCTION: true, IS_API_MOCK: false }));

const gtagScripts = () => document.head.querySelectorAll('script[src^="https://www.googletagmanager.com/gtag/js"]');
const queuedCommands = () => (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
const commandsNamed = (name: string) => queuedCommands().filter(([command]) => command === name);
const arriveFrom = (referrer: string): void => {
  Object.defineProperty(document, 'referrer', { value: referrer, configurable: true });
};

describe('analytics', () => {
  afterEach(() => {
    gtagScripts().forEach((script) => script.remove());
    delete window.gtag;
    delete window.dataLayer;
    Reflect.deleteProperty(document, 'referrer');
    window.history.replaceState(null, '', '/');
  });

  it('loads Google Analytics once and leaves counting page views to the site', () => {
    initAnalytics();
    initAnalytics();

    expect(gtagScripts()).toHaveLength(1);
    // 換頁由本站送；GA 自己也送的話，每一頁會算兩次
    expect(commandsNamed('config')).toEqual([['config', GA_MEASUREMENT_ID, { send_page_view: false, page_referrer: '' }]]);
    expect(commandsNamed('event')).toHaveLength(0);
  });

  it.each([
    ['a page whose address names a place', 'https://maps.example/place/25.033964,121.564468?center=25.03,121.56#17z', 'https://maps.example/'],
    ['a page of this site, keeping the port', `${window.location.origin}/judgments?keyword=someone`, `${window.location.origin}/`],
    ['an app', 'android-app://com.example.reader/', 'android-app://com.example.reader/'],
    ['a site that already gives only its name', 'https://www.google.com/', 'https://www.google.com/'],
    ['something that is not an address', 'not an address', ''],
  ])('tells Google Analytics which site the visitor came from, not which page: %s', (_name, referrer, expected) => {
    arriveFrom(referrer);

    initAnalytics();

    expect(commandsNamed('config')).toEqual([['config', GA_MEASUREMENT_ID, { send_page_view: false, page_referrer: expected }]]);
  });

  it('reports the page it is given, and leaves the title to what it was told beforehand', () => {
    initAnalytics();
    trackPageView('/geo-hazards');
    trackPageView('/judgments?keyword=rent');

    expect(commandsNamed('event')).toEqual([
      ['event', 'page_view', { page_path: '/geo-hazards', page_location: `${window.location.origin}/geo-hazards` }],
      ['event', 'page_view', { page_path: '/judgments?keyword=rent', page_location: `${window.location.origin}/judgments?keyword=rent` }],
    ]);
  });

  it('gives Google Analytics the title of the site at startup, so an event sent before any page has reported its title never reads the tab', () => {
    initAnalytics();

    expect(commandsNamed('set')).toEqual([['set', { page_title: DEFAULT_TITLE }]]);
  });

  it.each([
    ['/judgments?key%77ord=someone'],
    // 後面另有一個寫法標準的同名參數（本站讀的是第一個），也不能因此放行
    ['/judgments?key%77ord=someone&keyword=a'],
  ])('stays off for a page load whose address is not in the standard spelling, where data redaction could miss a parameter the site reads: %s', (address) => {
    window.history.replaceState(null, '', address);

    initAnalytics();
    reportPageTitle('判決查詢結果｜租屋通');
    trackPageView('/judgments?keyword=someone');

    expect(gtagScripts()).toHaveLength(0);
    expect(window.dataLayer).toBeUndefined();
  });

  it('starts for a search address in the standard spelling, which holds percent-encoded characters', () => {
    window.history.replaceState(null, '', '/judgments?keyword=%E7%8E%8B%E5%B0%8F%E6%98%8E&page=2');

    initAnalytics();

    expect(gtagScripts()).toHaveLength(1);
  });

  it('tells Google Analytics the page title to put on every later event', () => {
    initAnalytics();

    reportPageTitle('判決查詢結果｜租屋通');

    expect(commandsNamed('set').at(-1)).toEqual(['set', { page_title: '判決查詢結果｜租屋通' }]);
  });

  it.each([
    ['outside production', { IS_PRODUCTION: false, IS_API_MOCK: false }],
    ['against the mock API', { IS_PRODUCTION: true, IS_API_MOCK: true }],
  ])('stays off %s', async (_name, env) => {
    vi.resetModules();
    vi.doMock('@/shared/constants/env', async (importOriginal) => ({ ...(await importOriginal<object>()), ...env }));
    const analytics = await import('./analytics');

    analytics.initAnalytics();
    analytics.reportPageTitle('常見問題｜租屋通');
    analytics.trackPageView('/faq');

    expect(gtagScripts()).toHaveLength(0);
    expect(window.dataLayer).toBeUndefined();
  });
});
