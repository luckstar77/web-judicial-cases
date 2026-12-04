import { afterEach, describe, expect, it, vi } from 'vitest';
import { tidyAddressBar, readPointState, toPointState } from './point-link';

const visit = (url: string): void => window.history.replaceState(null, '', url);
const addressBar = (): string => `${window.location.pathname}${window.location.search}${window.location.hash}`;

describe('readPointState', () => {
  it('reads back what toPointState wrote', () => {
    expect(readPointState(toPointState({ lat: '25.033964', lng: '121.564468' }))).toEqual({ lat: '25.033964', lng: '121.564468' });
    expect(readPointState(toPointState({ lat: 'abc', lng: null }))).toEqual({ lat: 'abc', lng: null });
  });

  it.each([
    [null],
    [undefined],
    ['geoPoint'],
    [5],
    [{}],
    [{ geoPoint: null }],
    [{ geoPoint: 'x' }],
    [{ geoPoint: { lat: 25.03, lng: '121.56' } }],
    [{ geoPoint: { lat: '25.03' } }],
  ])('ignores history state that is not a point: %j', (state) => {
    expect(readPointState(state)).toBeNull();
  });
});

describe('tidyAddressBar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    visit('/');
  });

  it.each([
    // 不分路徑
    ['/geo-hazards?lat=25.033964&lng=121.564468', '/geo-hazards'],
    ['/?lat=25.033964&lng=121.564468', '/'],
    // 只帶一半、寫錯的也要拿掉，由頁面說明格式不正確
    ['/geo-hazards?lat=abc', '/geo-hazards'],
    ['/geo-hazards?lat&lng', '/geo-hazards'],
    // 其他參數與 hash 留著
    ['/geo-hazards?utm_source=line&lat=25.033964&lng=121.564468#sources', '/geo-hazards?utm_source=line#sources'],
    // 寫法不同、瀏覽器仍會讀成 lat／lng 的參數也要拿掉
    ['/geo-hazards?l%61t=25&x=1', '/geo-hazards?x=1'],
    // 路徑以兩條斜線開頭時，不能被當成另一個網域
    ['//geo-hazards?lat=25.033964&lng=121.564468', '//geo-hazards'],
    // 其他參數改成標準寫法：本站讀成 keyword 的參數，網址上就寫成 keyword，GA 的資料遮蓋才比對得到
    ['/judgments/7?utm_source=line&key%77ord=%E7%8E%8B#top', '/judgments/7?utm_source=line&keyword=%E7%8E%8B#top'],
    ['/cases?%6B%65%79%77%6F%72%64=A123456789', '/cases?keyword=A123456789'],
  ])('cleans %s to %s without adding a history entry', (address, expected) => {
    visit(`${window.location.origin}${address}`);
    const entryCount = window.history.length;

    tidyAddressBar();

    expect(addressBar()).toBe(expected);
    expect(window.history.length).toBe(entryCount);
  });

  it('keeps the names and values of the other parameters', () => {
    visit('/geo-hazards?a%20b=1&lat=25&flag&lng=121&q=x+y&utm_campaign=2026%2F12');

    tidyAddressBar();

    expect([...new URLSearchParams(window.location.search)]).toEqual([
      ['a b', '1'],
      ['flag', ''],
      ['q', 'x y'],
      ['utm_campaign', '2026/12'],
    ]);
  });

  it.each([
    ['/judgments?keyword=rent&page=2#top', '/judgments?keyword=rent&page=2#top'],
    ['/geo-hazards', '/geo-hazards'],
    // 只改寫法，名稱和值不變
    ['/faq?flag&a%20b=1', '/faq?flag=&a+b=1'],
  ])('keeps what the history entry of %s, which carries no coordinates, remembers, and shows %s', (address, expected) => {
    const state = { usr: { from: '/cases' }, key: 'k1', idx: 1 };
    window.history.replaceState(state, '', address);

    tidyAddressBar();

    expect(addressBar()).toBe(expected);
    expect(window.history.state).toEqual(state);
  });

  it('lets the site start even when the browser refuses to change the address', () => {
    visit('/geo-hazards?lat=25.033964&lng=121.564468');
    vi.spyOn(window.history, 'replaceState').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });

    expect(() => tidyAddressBar()).not.toThrow();
  });
});
