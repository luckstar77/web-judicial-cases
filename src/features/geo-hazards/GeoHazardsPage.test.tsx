import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockDb, type MockDb } from '@/mocks/db';
import { createGeoHazardDatasetFixtures } from '@/mocks/fixtures/geo-hazards';
import { createHandlers } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import type { GeoPoint } from '@/shared/api/types';
import { API_CODES, API_PATHS } from '@/shared/constants/api';
import { API_BASE_URL } from '@/shared/constants/env';
import { ROUTES } from '@/shared/constants/routes';
import { renderWithProviders } from '@/test/render';
import type { createGeocoder } from './geocoder';
import { GeoHazardsPage } from './GeoHazardsPage';
import { type RawPoint, readPointState, toPointState } from './point-link';

const MAP_CLICK_POINT: GeoPoint = { lat: 25.0143, lng: 121.4635 };
const MAP_SECOND_CLICK_POINT: GeoPoint = { lat: 25.0144, lng: 121.4636 };
const TILE_TEMPLATE = 'https://gis.example.gov.tw/MapServer/tile/{z}/{y}/{x}';

// jsdom 沒有版面，Leaflet 無法運作：以按鈕模擬「在地圖上點選」
vi.mock('./components/GeoHazardMap', () => ({
  GeoHazardMap: ({ onSelect, liquefactionTileUrl }: { onSelect: (point: GeoPoint) => void; liquefactionTileUrl?: string }) => (
    <div data-testid="map" data-tile-url={liquefactionTileUrl ?? ''}>
      <button type="button" onClick={() => onSelect(MAP_CLICK_POINT)}>
        模擬點選地圖
      </button>
      <button
        type="button"
        onClick={() => {
          // 連點兩下：第二下發生在 React 重新渲染之前
          onSelect(MAP_CLICK_POINT);
          onSelect(MAP_SECOND_CLICK_POINT);
        }}
      >
        模擬連點地圖
      </button>
    </div>
  ),
}));

// 節流間隔另有單元測試（geocoder.test.ts）；頁面測試不等真實的 1.1 秒，但仍透過 MSW 走完整的 fetch 流程
vi.mock('./geocoder', async (importOriginal) => {
  const actual = await importOriginal<{ createGeocoder: typeof createGeocoder }>();
  return { ...actual, geocoder: actual.createGeocoder({ sleep: async () => undefined }) };
});

const GEO_PATH_PREFIX = '/geo_hazards/';
const LOOKUP_PATHS = [API_PATHS.geoLiquefaction, API_PATHS.geoActiveFaults];

/** 帶著選定的位置進頁面（位置放在瀏覽紀錄的 state；連結上的座標在全站啟動時就搬進來了） */
const renderPage = (point?: RawPoint) => renderWithProviders(<GeoHazardsPage />, { route: ROUTES.geoHazards, state: point && toPointState(point) });

/** 選定的位置放在瀏覽紀錄的 state，不放在網址上 */
const pointOf = (location: { state: unknown }) => readPointState(location.state);

describe('GeoHazardsPage', () => {
  let db: MockDb;
  const requestedPaths: string[] = [];
  const recordRequest = ({ request }: { request: Request }) => {
    requestedPaths.push(new URL(request.url).pathname);
  };

  beforeEach(() => {
    db = createMockDb();
    server.use(...createHandlers({ db }));
    requestedPaths.length = 0;
    server.events.on('request:start', recordRequest);
  });

  afterEach(() => {
    server.events.removeListener('request:start', recordRequest);
  });

  const lookupRequests = () => requestedPaths.filter((path) => LOOKUP_PATHS.some((lookup) => path.endsWith(lookup)));

  it('asks the user to pick a location when there are no coordinates', async () => {
    renderPage();

    expect(screen.getByRole('heading', { name: '地質風險查詢', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('先選一個地點')).toBeInTheDocument();
    expect(await screen.findByTestId('map')).toBeInTheDocument();
    expect(lookupRequests()).toEqual([]);
  });

  it('looks up both hazards for the selected point', async () => {
    renderPage({ lat: '25.033964', lng: '121.564468' });

    const liquefaction = await screen.findByRole('region', { name: '土壤液化潛勢' });
    expect(await within(liquefaction).findByText('高潛勢')).toBeInTheDocument();
    expect(within(liquefaction).getByText(/強震時發生土壤液化的可能性較高/)).toBeInTheDocument();
    expect(within(liquefaction).getByText('圖資年份：2026')).toBeInTheDocument();

    const faults = screen.getByRole('region', { name: '活動斷層' });
    expect(await within(faults).findByRole('heading', { name: '山腳斷層' })).toBeInTheDocument();
    expect(within(faults).getAllByText(/第一類/).length).toBeGreaterThan(0);
    expect(within(faults).getAllByText(/推測或隱伏/).length).toBeGreaterThan(0);
    expect(within(faults).getByText(/^約 8\.\d 公里$/)).toBeInTheDocument();
    expect(within(faults).getByRole('list', { name: '10 公里內的活動斷層' })).toHaveTextContent('山腳斷層');
    expect(within(faults).queryByText(/150 公尺內/)).not.toBeInTheDocument();

    expect(screen.getByText('25.033964, 121.564468')).toBeInTheDocument();
    expect(screen.getByText(/僅供租屋、看房時初步參考，不代表個別建物的安全性/)).toBeInTheDocument();
  });

  it('shows the data sources required by the API contract', async () => {
    renderPage({ lat: '25.033964', lng: '121.564468' });

    const sources = await screen.findByRole('region', { name: '資料來源' });
    expect(await within(sources).findByRole('heading', { name: '土壤液化潛勢圖' })).toBeInTheDocument();
    expect(within(sources).getByRole('heading', { name: '臺灣活動斷層分布圖' })).toBeInTheDocument();
    expect(within(sources).getAllByText('經濟部地質調查及礦業管理中心')).toHaveLength(2);
    expect(within(sources).getAllByText('政府資料開放授權條款－第1版')).toHaveLength(2);
    expect(within(sources).getByText(/圖資以 100 公尺網格製作/)).toBeInTheDocument();
    expect(within(sources).getByText(/是否位於活動斷層地質敏感區以主管機關公告為準/)).toBeInTheDocument();
    expect(within(sources).getByText('每月自動向官方確認，有變動才更新')).toBeInTheDocument();
    expect(within(sources).getByText('每年自動向官方確認，有變動才更新')).toBeInTheDocument();
    expect(within(sources).getByText('Soil_cgs_2026/Soil_20260921')).toBeInTheDocument();
    const links = within(sources).getAllByRole('link', { name: /官方查詢網站/ });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['https://liquefaction.gsmma.gov.tw', 'https://www.geologycloud.tw']);
    links.forEach((link) => expect(link).toHaveAttribute('rel', expect.stringContaining('noopener')));
  });

  it('warns when the point is within 150 m of a fault trace and explains it is an estimate', async () => {
    renderPage({ lat: '25.08', lng: '121.5' });

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('距離活動斷層跡 150 公尺內');
    expect(warning).toHaveTextContent('非政府公告的地質敏感區');
  });

  it('says so when no fault is within 10 km', async () => {
    renderPage({ lat: '21.95', lng: '120.8' });

    const faults = await screen.findByRole('region', { name: '活動斷層' });
    expect(await within(faults).findByText('10 公里內沒有活動斷層。')).toBeInTheDocument();
    expect(within(faults).getByText(/^約 \d+ 公里$/)).toBeInTheDocument();
  });

  it('shows a friendly message for 20400 without hiding the other result', async () => {
    db.geoHazardDatasets.forEach((dataset) => {
      if (dataset.code === 'liquefaction') {
        dataset.isAvailable = false;
      }
    });

    renderPage({ lat: '25.033964', lng: '121.564468' });

    const liquefaction = await screen.findByRole('region', { name: '土壤液化潛勢' });
    expect(await within(liquefaction).findByText(/土壤液化潛勢圖資正在準備中/)).toBeInTheDocument();
    expect(within(liquefaction).queryByText('資料載入失敗')).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '山腳斷層' })).toBeInTheDocument();
  });

  it('shows a retryable error for other failures', async () => {
    server.use(
      http.get(`${API_BASE_URL}${API_PATHS.geoActiveFaults}`, () =>
        HttpResponse.json({ status: 'error', code: API_CODES.serverError, error: { message: 'boom' } }, { status: 500 }),
      ),
    );

    renderPage({ lat: '25.033964', lng: '121.564468' });

    const faults = await screen.findByRole('region', { name: '活動斷層' });
    expect(await within(faults).findByRole('button', { name: '重新載入' })).toBeInTheDocument();
  });

  it.each([
    [{ lat: '35.68', lng: '139.76' }, /超出查詢範圍/],
    [{ lat: 'abc', lng: '121' }, /連結中的座標格式不正確/],
    [{ lat: '25.03', lng: null }, /連結中的座標格式不正確/],
  ])('explains what is wrong with the point %j of a link instead of calling the API', async (point, message) => {
    renderPage(point);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(lookupRequests()).toEqual([]);
  });

  it('takes the point from the history state only: an in-app link that writes coordinates into the address shows no point, so it cannot go unnoticed', async () => {
    // 這種連結會讓分析工具在換頁的當下讀到座標；頁面不認它，寫的人一試就會發現，改用 toPointState
    renderWithProviders(<GeoHazardsPage />, { route: `${ROUTES.geoHazards}?lat=25.033964&lng=121.564468` });

    expect(screen.getByText('先選一個地點')).toBeInTheDocument();
    expect(await screen.findByTestId('map')).toBeInTheDocument();
    expect(lookupRequests()).toEqual([]);
  });

  it('searches a landmark on submit and keeps the coordinates out of the address bar', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.type(screen.getByRole('textbox', { name: '輸入地址或地標' }), '台北101');
    await user.click(screen.getByRole('button', { name: '搜尋' }));

    await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '25.033964', lng: '121.564468' }));
    expect(router.state.location.search).toBe('');
    expect(await screen.findByText('高潛勢')).toBeInTheDocument();
    expect(screen.getAllByText(/台北101, 7, 信義路五段/).length).toBeGreaterThan(0);
  });

  it('does not search while typing', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('textbox', { name: '輸入地址或地標' }), '台北101');

    expect(requestedPaths.some((path) => path === '/search')).toBe(false);
  });

  it('falls back to the street when the house number is not found and tells the user', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.type(screen.getByRole('textbox', { name: '輸入地址或地標' }), '臺北市信義區市府路1號');
    await user.click(screen.getByRole('button', { name: '搜尋' }));

    expect(await screen.findByText(/找不到門牌，已定位到所在路段，請在地圖上點選確切位置/)).toBeInTheDocument();
    await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '25.0375', lng: '121.5637' }));
  });

  it('lets the user choose among several results', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.type(screen.getByRole('textbox', { name: '輸入地址或地標' }), '車站');
    await user.click(screen.getByRole('button', { name: '搜尋' }));

    const options = await screen.findByRole('list', { name: '搜尋結果' });
    expect(within(options).getAllByRole('button')).toHaveLength(3);
    expect(pointOf(router.state.location)).toBeNull();

    await user.click(within(options).getByRole('button', { name: /板橋車站/ }));

    await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '25.0143', lng: '121.4635' }));
    expect(await screen.findByText('中潛勢')).toBeInTheDocument();
  });

  it('explains when nothing is found', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('textbox', { name: '輸入地址或地標' }), '不存在的地方');
    await user.click(screen.getByRole('button', { name: '搜尋' }));

    expect(await screen.findByText(/找不到「不存在的地方」/)).toBeInTheDocument();
  });

  it('shows the OpenStreetMap attribution next to the address search', () => {
    renderPage();

    expect(screen.getByText(/地址搜尋由 OpenStreetMap 提供/)).toBeInTheDocument();
    // 講清楚輸入的內容會離開本站
    expect(screen.getByText(/輸入的文字會送到該服務查詢/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '© OpenStreetMap contributors' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  });

  it('selects the point clicked on the map', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.click(await screen.findByRole('button', { name: '模擬點選地圖' }));

    await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '25.0143', lng: '121.4635' }));
    expect(router.state.location.search).toBe('');
    expect(await screen.findByText('中潛勢')).toBeInTheDocument();
  });

  it('keeps the scroll position when a point is selected, so tapping the map does not jump to the top of the page', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.click(await screen.findByRole('button', { name: '模擬點選地圖' }));

    await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '25.0143', lng: '121.4635' }));
    expect(router.state.preventScrollReset).toBe(true);
  });

  it('adds a single history entry when the map is clicked twice in quick succession', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.click(await screen.findByRole('button', { name: '模擬連點地圖' }));

    await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '25.0144', lng: '121.4636' }));
    expect(router.state.historyAction).toBe('REPLACE');
    // 上一頁回到還沒選點的畫面：只多了一筆紀錄，而且是加在原本那一頁之後
    await act(() => router.navigate(-1));
    await waitFor(() => expect(pointOf(router.state.location)).toBeNull());
  });

  describe('revealing the results', () => {
    const RESULTS_BELOW_THE_FOLD = { top: 2000 } as DOMRect;
    let scrollIntoView: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    const searchTaipei101 = async () => {
      const user = userEvent.setup();
      await user.type(screen.getByRole('textbox', { name: '輸入地址或地標' }), '台北101');
      await user.click(screen.getByRole('button', { name: '搜尋' }));
      expect(await screen.findByText('高潛勢')).toBeInTheDocument();
    };

    it('scrolls to the results after a search when they are below the fold, as on a phone', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(RESULTS_BELOW_THE_FOLD);
      renderPage();

      await searchTaipei101();

      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('region', { name: '查詢結果' }));
    });

    it('does not scroll when the results are already on screen', async () => {
      renderPage();

      await searchTaipei101();

      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('does not scroll away from the map when the point is picked on the map', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(RESULTS_BELOW_THE_FOLD);
      const user = userEvent.setup();
      renderPage();

      await user.click(await screen.findByRole('button', { name: '模擬點選地圖' }));

      expect(await screen.findByText('中潛勢')).toBeInTheDocument();
      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });

  it('passes the official tile URL template from the datasets API to the map', async () => {
    server.use(
      http.get(`${API_BASE_URL}${API_PATHS.geoDatasets}`, () =>
        HttpResponse.json({
          status: 'ok',
          code: API_CODES.success,
          data: {
            list: createGeoHazardDatasetFixtures(new Date()).map((item) => (item.code === 'liquefaction' ? { ...item, tileUrlTemplate: TILE_TEMPLATE } : item)),
          },
        }),
      ),
    );

    renderPage();

    await waitFor(() => expect(screen.getByTestId('map')).toHaveAttribute('data-tile-url', TILE_TEMPLATE));
  });

  describe('current location', () => {
    const originalGeolocation = Object.getOwnPropertyDescriptor(window.navigator, 'geolocation');

    const stubGeolocation = (getCurrentPosition: Geolocation['getCurrentPosition']) => {
      Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });
    };

    afterEach(() => {
      if (originalGeolocation) {
        Object.defineProperty(window.navigator, 'geolocation', originalGeolocation);
      } else {
        Reflect.deleteProperty(window.navigator, 'geolocation');
      }
    });

    it('uses the current position', async () => {
      stubGeolocation((success) => success({ coords: { latitude: 22.6115, longitude: 120.3005 } } as GeolocationPosition));
      const user = userEvent.setup();
      const { router } = renderPage();

      await user.click(screen.getByRole('button', { name: '使用目前位置' }));

      await waitFor(() => expect(pointOf(router.state.location)).toEqual({ lat: '22.6115', lng: '120.3005' }));
      expect(await screen.findByText('低潛勢')).toBeInTheDocument();
    });

    it('explains a denied permission', async () => {
      stubGeolocation((_success, failure) => failure?.({ code: 1, message: 'denied' } as GeolocationPositionError));
      const user = userEvent.setup();
      renderPage();

      await user.click(screen.getByRole('button', { name: '使用目前位置' }));

      expect(await screen.findByText(/定位權限未開啟/)).toBeInTheDocument();
    });

    it('explains when geolocation is not supported', async () => {
      Reflect.deleteProperty(window.navigator, 'geolocation');
      const user = userEvent.setup();
      renderPage();

      await user.click(screen.getByRole('button', { name: '使用目前位置' }));

      expect(await screen.findByText(/不支援定位/)).toBeInTheDocument();
    });
  });

  it('does not request anything from geo hazard endpoints other than datasets before a point is chosen', async () => {
    renderPage();

    await screen.findByTestId('map');
    await waitFor(() => expect(requestedPaths.some((path) => path.endsWith(API_PATHS.geoDatasets))).toBe(true));
    expect(requestedPaths.filter((path) => path.includes(GEO_PATH_PREFIX) && !path.endsWith(API_PATHS.geoDatasets))).toEqual([]);
  });
});
