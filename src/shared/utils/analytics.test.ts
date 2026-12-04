import { afterEach, describe, expect, it, vi } from 'vitest';
import { GA_MEASUREMENT_ID } from '@/shared/constants/site';
import { initAnalytics, trackPageView } from './analytics';

// 分析只在 production 且非 mock 模式啟用
vi.mock('@/shared/constants/env', async (importOriginal) => ({ ...(await importOriginal<object>()), IS_PRODUCTION: true, IS_API_MOCK: false }));

const gtagScripts = () => document.head.querySelectorAll('script[src^="https://www.googletagmanager.com/gtag/js"]');
const queuedCommands = () => (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
const commandsNamed = (name: string) => queuedCommands().filter(([command]) => command === name);
const visit = (address: string): void => window.history.replaceState(null, '', address);
const arriveFrom = (referrer: string): void => {
  Object.defineProperty(document, 'referrer', { value: referrer, configurable: true });
};

describe('analytics', () => {
  afterEach(() => {
    gtagScripts().forEach((script) => script.remove());
    delete window.gtag;
    delete window.dataLayer;
    Reflect.deleteProperty(document, 'referrer');
    visit('/');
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

  it('reports each page as the address bar shows it, without what follows the #', () => {
    initAnalytics();
    visit('/geo-hazards');
    trackPageView();
    visit('/judgments?keyword=rent#top');
    trackPageView();

    expect(commandsNamed('event')).toEqual([
      ['event', 'page_view', { page_path: '/geo-hazards', page_location: `${window.location.origin}/geo-hazards`, page_title: document.title }],
      [
        'event',
        'page_view',
        { page_path: '/judgments?keyword=rent', page_location: `${window.location.origin}/judgments?keyword=rent`, page_title: document.title },
      ],
    ]);
  });

  it.each([
    ['outside production', { IS_PRODUCTION: false, IS_API_MOCK: false }],
    ['against the mock API', { IS_PRODUCTION: true, IS_API_MOCK: true }],
  ])('stays off %s', async (_name, env) => {
    vi.resetModules();
    vi.doMock('@/shared/constants/env', async (importOriginal) => ({ ...(await importOriginal<object>()), ...env }));
    const analytics = await import('./analytics');

    analytics.initAnalytics();
    analytics.trackPageView();

    expect(gtagScripts()).toHaveLength(0);
    expect(window.dataLayer).toBeUndefined();
  });
});
