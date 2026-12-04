import { type BrowserContext, expect, type Page, test } from '@playwright/test';

/** 1×1 透明 PNG：假造底圖圖磚，e2e 不對外連線。 */
const TRANSPARENT_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1']);
const BASEMAP_HOSTNAME = 'wmts.nlsc.gov.tw';
/** 選定的位置不會出現在網址上（放在瀏覽紀錄的 state），所以選點前後網址都一樣 */
const PAGE_URL = /\/geo-hazards$/;
const TAIPEI_101_LINK = '/geo-hazards?lat=25.033964&lng=121.564468';
/** 手指好點的最小高度（Apple 與 Google 的介面指引都在 44～48px 上下） */
const MIN_TOUCH_TARGET_PX = 44;
const LIQUEFACTION_LABELS = /^(高潛勢|中潛勢|低潛勢|未調查區)$/;

/**
 * 攔截所有外部主機：底圖圖磚回透明 PNG，其他（含 Nominatim，正常情況應已被 MSW 攔下）一律中止。
 * 回傳實際被攔到的外部網址，測試可確認沒有預期外的對外請求。
 */
const blockExternalRequests = async (context: BrowserContext): Promise<string[]> => {
  const externalRequests: string[] = [];
  await context.route(
    (url) => !LOCAL_HOSTNAMES.has(url.hostname),
    async (route) => {
      const url = new URL(route.request().url());
      externalRequests.push(url.href);
      if (url.hostname === BASEMAP_HOSTNAME) {
        await route.fulfill({ status: 200, contentType: 'image/png', body: TRANSPARENT_PNG });
        return;
      }
      await route.abort('blockedbyclient');
    },
  );
  return externalRequests;
};

const unexpectedHosts = (externalRequests: string[]) =>
  externalRequests.map((href) => new URL(href).hostname).filter((hostname) => hostname !== BASEMAP_HOSTNAME);

const expectTaipei101Results = async (page: Page) => {
  const liquefaction = page.getByRole('region', { name: '土壤液化潛勢' });
  await expect(liquefaction.getByText('高潛勢')).toBeVisible();
  const faults = page.getByRole('region', { name: '活動斷層' });
  await expect(faults.getByRole('heading', { name: '山腳斷層' })).toBeVisible();
  await expect(faults.getByText(/^約 [\d.]+ 公里$/)).toBeVisible();
};

const mapOf = (page: Page) => page.getByTestId('geo-hazard-map');

const MOCK_TILE_ORIGIN = 'https://liquefaction-tiles.mock.test';
/** 官方液化潛勢圖磚服務公布的涵蓋範圍（臺灣本島）；範圍外的圖磚官方回 404 */
const OFFICIAL_LIQUEFACTION_MAP = { west: 120.0308, east: 122.0075, south: 21.8956, north: 25.3003 };
/** mock 的山腳斷層有一個頂點在這裡；以它為查詢點時，斷層線會通過地圖正中央 */
const ON_SHANJIAO_FAULT_URL = '/geo-hazards?lat=25.08&lng=121.5';
const SHANJIAO_TOOLTIP = '山腳斷層（第一類・推測或隱伏）';
/** Leaflet 的 canvas 每 32ms 才處理一次滑鼠移動 */
const HOVER_SETTLE_MS = 40;
const SWEEP_RADIUS_PX = 8;
const SWEEP_ROWS_PX = [0, -1, 1, -2, 2];

/**
 * 在地圖正中央附近逐像素移動滑鼠，直到碰到斷層線、出現名稱提示為止。
 * 線寬只有 3px，而地圖中心可能有 1px 的取整誤差，所以用掃的。
 */
const hoverFaultAtMapCentre = async (page: Page): Promise<boolean> => {
  const box = await mapOf(page).boundingBox();
  if (!box) {
    return false;
  }
  const centreX = box.x + box.width / 2;
  const centreY = box.y + box.height / 2;
  const tooltip = page.locator('.leaflet-tooltip');
  for (const dy of SWEEP_ROWS_PX) {
    for (let dx = -SWEEP_RADIUS_PX; dx <= SWEEP_RADIUS_PX; dx += 1) {
      await page.mouse.move(centreX + dx, centreY + dy);
      await page.waitForTimeout(HOVER_SETTLE_MS);
      if ((await tooltip.count()) > 0) {
        return true;
      }
    }
  }
  return false;
};

test('search a landmark → see liquefaction and the nearest fault → the point survives a reload without ever being in the address bar', async ({
  page,
  context,
}) => {
  const externalRequests = await blockExternalRequests(context);
  await page.goto('/geo-hazards');
  await expect(page.getByRole('heading', { name: '地質風險查詢', level: 1 })).toBeVisible();

  await page.getByRole('textbox', { name: '輸入地址或地標' }).fill('台北101');
  await page.getByRole('button', { name: '搜尋', exact: true }).click();

  await expectTaipei101Results(page);
  await expect(page).toHaveURL(PAGE_URL);
  await expect(page.getByRole('region', { name: '資料來源' }).getByText('每月自動向官方確認，有變動才更新')).toBeVisible();
  await expect(page.getByRole('region', { name: '資料來源' }).getByText('每年自動向官方確認，有變動才更新')).toBeVisible();
  await expect(page).toHaveTitle(/地質風險查詢｜租屋通/);

  await page.reload();

  await expectTaipei101Results(page);
  await expect(page).toHaveURL(PAGE_URL);
  await expect(mapOf(page)).toHaveClass(/leaflet-container/);
  expect(unexpectedHosts(externalRequests)).toEqual([]);
});

test('an address with a house number falls back to the street', async ({ page, context }) => {
  const externalRequests = await blockExternalRequests(context);
  await page.goto('/geo-hazards');

  await page.getByRole('textbox', { name: '輸入地址或地標' }).fill('臺北市信義區市府路1號');
  await page.getByRole('button', { name: '搜尋', exact: true }).click();

  await expect(page.getByText('找不到門牌，已定位到所在路段，請在地圖上點選確切位置。')).toBeVisible();
  await expect(page.getByText('25.037500, 121.563700')).toBeVisible();
  await expect(page).toHaveURL(PAGE_URL);
  expect(unexpectedHosts(externalRequests)).toEqual([]);
});

test('clicking the map selects a point and looks it up', async ({ page, context }) => {
  const externalRequests = await blockExternalRequests(context);
  await page.goto('/geo-hazards');
  const map = mapOf(page);
  await expect(map).toHaveClass(/leaflet-container/);

  await map.click();

  await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText(LIQUEFACTION_LABELS)).toBeVisible();
  await expect(page).toHaveURL(PAGE_URL);
  await expect(page.getByRole('region', { name: '活動斷層' }).getByText('最近的活動斷層')).toBeVisible();
  expect(externalRequests.some((href) => new URL(href).hostname === BASEMAP_HOSTNAME)).toBe(true);
  expect(unexpectedHosts(externalRequests)).toEqual([]);
});

test('draws the fault traces where the API says they are, and the layer switch removes them', async ({ page, context }) => {
  const externalRequests = await blockExternalRequests(context);
  await page.goto(ON_SHANJIAO_FAULT_URL);
  await expect(mapOf(page)).toHaveClass(/leaflet-container/);
  await expect(page.getByRole('region', { name: '活動斷層' }).getByRole('heading', { name: '山腳斷層' })).toBeVisible();

  // 選定點就在斷層線上：提示仍要出得來（選定點的圖示不能擋住底下的斷層線）
  await expect.poll(() => hoverFaultAtMapCentre(page), { timeout: 20_000 }).toBe(true);
  await expect(page.locator('.leaflet-tooltip')).toHaveText(SHANJIAO_TOOLTIP);

  await page.getByRole('button', { name: '活動斷層圖層' }).click();
  await page.mouse.move(0, 0);
  // 提示框淡出需要一點時間：等它消失後再掃一次，確認線真的不在了
  await expect(page.locator('.leaflet-tooltip')).toHaveCount(0);
  expect(await hoverFaultAtMapCentre(page)).toBe(false);
  expect(unexpectedHosts(externalRequests)).toEqual([]);
});

test('asks for liquefaction tiles only where the official map has data, at the overview and when zoomed in on the coast', async ({ page, context }) => {
  await blockExternalRequests(context);
  const map = mapOf(page);
  const tiles = map.locator(`img.leaflet-tile[src^="${MOCK_TILE_ORIGIN}/"]`);
  /** 每張圖磚涵蓋的經緯度範圍（Web Mercator 的 z/y/x → 西、東、南、北） */
  const tileExtents = () =>
    tiles.evaluateAll((images) =>
      images.map((image) => {
        const [, z, y, x] = /\/tile\/(\d+)\/(\d+)\/(\d+)$/.exec((image as HTMLImageElement).src)?.map(Number) ?? [];
        const count = 2 ** z;
        const toLat = (row: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / count))) * 180) / Math.PI;
        return { west: (x / count) * 360 - 180, east: ((x + 1) / count) * 360 - 180, north: toLat(y), south: toLat(y + 1) };
      }),
    );
  const outsideOfficialMap = async () =>
    (await tileExtents()).filter(
      (tile) =>
        tile.east <= OFFICIAL_LIQUEFACTION_MAP.west ||
        tile.west >= OFFICIAL_LIQUEFACTION_MAP.east ||
        tile.north <= OFFICIAL_LIQUEFACTION_MAP.south ||
        tile.south >= OFFICIAL_LIQUEFACTION_MAP.north,
    );

  // 全臺視角：兩側是海，海上沒有圖資
  await page.goto('/geo-hazards');
  await expect(map).toHaveClass(/leaflet-container/);
  await expect(tiles.first()).toBeAttached();
  expect(await outsideOfficialMap()).toEqual([]);

  // 放大到圖資範圍的西緣：畫面左半在範圍外
  await page.goto('/geo-hazards?lat=23.1&lng=120.03');
  await expect(page.getByText('23.100000, 120.030000')).toBeVisible();
  await expect(tiles.first()).toBeAttached();
  expect(await outsideOfficialMap()).toEqual([]);
});

test('overlays the liquefaction tiles from the URL template the API provides, and the layer switch removes them', async ({ page, context }) => {
  const externalRequests = await blockExternalRequests(context);
  await page.goto(TAIPEI_101_LINK);
  const map = mapOf(page);
  await expect(map).toHaveClass(/leaflet-container/);
  const tiles = map.locator(`img.leaflet-tile[src^="${MOCK_TILE_ORIGIN}/"]`);

  await expect(tiles.first()).toBeAttached();
  expect(await tiles.first().getAttribute('src')).toMatch(/\/MapServer\/tile\/\d+\/\d+\/\d+$/);
  // 圖磚由 MSW 回應（mock 模式不連外），確實載入成功而不是破圖
  await expect.poll(() => tiles.evaluateAll((images) => images.some((image) => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);

  const toggle = page.getByRole('button', { name: '土壤液化潛勢圖層' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(tiles).toHaveCount(0);
  await toggle.click();
  await expect(tiles.first()).toBeAttached();
  expect(unexpectedHosts(externalRequests)).toEqual([]);
});

test('a shared link shows its point, then the coordinates leave the address bar for good', async ({ page, context }) => {
  const externalRequests = await blockExternalRequests(context);
  const visitedUrls: string[] = [];
  page.on('framenavigated', (frame) => visitedUrls.push(frame.url()));

  await page.goto(TAIPEI_101_LINK);

  await expectTaipei101Results(page);
  await expect(page).toHaveURL(PAGE_URL);
  await expect(page.getByText('25.033964, 121.564468')).toBeVisible();

  // 之後不論在地圖上改點、重新整理或回上一頁再回來，座標都不會回到網址上
  visitedUrls.length = 0;
  await mapOf(page).click();
  await expect(page).toHaveURL(PAGE_URL);
  await page.reload();
  await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText(LIQUEFACTION_LABELS)).toBeVisible();
  await page.goto('/');
  await page.goBack();
  await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText(LIQUEFACTION_LABELS)).toBeVisible();
  expect(visitedUrls.filter((url) => /[?&](lat|lng)=/.test(url))).toEqual([]);
  expect(unexpectedHosts(externalRequests)).toEqual([]);
});

test('skipping to the main content with the keyboard keeps the selected point', async ({ page, context }) => {
  await blockExternalRequests(context);
  await page.goto(TAIPEI_101_LINK);
  await expectTaipei101Results(page);

  // 第一個可聚焦的元素就是「跳到主要內容」
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '跳到主要內容' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('main')).toBeFocused();
  await expect(page).toHaveURL(PAGE_URL);
  await expectTaipei101Results(page);
});

for (const [name, path] of [
  ['a mistyped path', '/geo-hazard'],
  ['the home page', '/'],
]) {
  // 只有地質風險頁自己清網址不夠：帶座標的連結落在別的頁面時，那一筆瀏覽紀錄會留著，之後按上一頁座標又回到網址列
  test(`coordinates on the address of ${name} are removed at once and do not come back with the back button`, async ({ page, context }) => {
    const externalRequests = await blockExternalRequests(context);
    const cleanAddress = `${path}?utm_source=line`;
    const addressBar = () => page.evaluate(() => `${window.location.pathname}${window.location.search}`);

    await page.goto(`${path}?lat=25.033964&utm_source=line&lng=121.564468`);
    await expect.poll(addressBar).toBe(cleanAddress);

    const visitedUrls: string[] = [];
    page.on('framenavigated', (frame) => visitedUrls.push(frame.url()));
    await page.getByRole('link', { name: '常見問題' }).first().click();
    await expect(page).toHaveURL(/\/faq$/);
    await page.goBack();
    await expect.poll(addressBar).toBe(cleanAddress);
    await page.goForward();
    await expect(page).toHaveURL(/\/faq$/);

    expect(visitedUrls.filter((url) => /[?&](lat|lng)=/.test(url))).toEqual([]);
    expect(unexpectedHosts(externalRequests)).toEqual([]);
  });
}

test.describe('mobile (360px, touch)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('tapping the map keeps the map on screen instead of jumping to the top of the page', async ({ page, context }) => {
    await blockExternalRequests(context);
    await page.goto('/geo-hazards');
    const map = mapOf(page);
    await expect(map).toHaveClass(/leaflet-container/);
    await map.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => window.scrollY);
    expect(scrollBefore).toBeGreaterThan(0);

    await map.tap();

    await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText(LIQUEFACTION_LABELS)).toBeAttached();
    await expect(page).toHaveURL(PAGE_URL);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
    await expect(map).toBeInViewport();
  });

  test('searching scrolls down to the results', async ({ page, context }) => {
    await blockExternalRequests(context);
    await page.goto('/geo-hazards');

    await page.getByRole('textbox', { name: '輸入地址或地標' }).fill('台北101');
    await page.getByRole('button', { name: '搜尋' }).click();

    await expect(page.getByRole('heading', { name: '查詢結果' })).toBeInViewport();
    await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText('高潛勢')).toBeVisible();
    await expect(page).toHaveURL(PAGE_URL);
  });

  test('layer switches are tall enough to tap with a finger', async ({ page, context }) => {
    await blockExternalRequests(context);
    await page.goto('/geo-hazards');

    for (const name of ['土壤液化潛勢圖層', '活動斷層圖層']) {
      const toggle = page.getByRole('button', { name });
      await expect(toggle).toBeVisible();
      expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }
  });

  test.describe('with permission to use the location', () => {
    // 板橋車站：mock 的中潛勢區
    test.use({ geolocation: { latitude: 25.0143, longitude: 121.4635 }, permissions: ['geolocation'] });

    test('uses the current location and scrolls down to the results', async ({ page, context }) => {
      const externalRequests = await blockExternalRequests(context);
      await page.goto('/geo-hazards');

      await page.getByRole('button', { name: '使用目前位置' }).click();

      await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText('中潛勢')).toBeVisible();
      await expect(page.getByRole('heading', { name: '查詢結果' })).toBeInViewport();
      await expect(page.getByText('25.014300, 121.463500')).toBeVisible();
      await expect(page).toHaveURL(PAGE_URL);
      expect(unexpectedHosts(externalRequests)).toEqual([]);
    });
  });

  test('reaches the page from the footer, fits the screen and selects a point by tapping the map', async ({ page, context }) => {
    const externalRequests = await blockExternalRequests(context);
    await page.goto('/');

    await page.locator('footer').getByRole('link', { name: '地質風險' }).click();

    await expect(page).toHaveURL(PAGE_URL);
    const map = mapOf(page);
    await expect(map).toHaveClass(/leaflet-container/);
    await expect(page.getByText('單指點一下地圖即可選擇位置；用兩指移動或縮放地圖。')).toBeVisible();
    // 單指拖曳關閉：單指在地圖上仍能捲動頁面
    await expect(map).not.toHaveClass(/leaflet-touch-drag/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    await map.tap();

    await expect(page.getByRole('region', { name: '土壤液化潛勢' }).getByText(LIQUEFACTION_LABELS)).toBeVisible();
    await expect(page).toHaveURL(PAGE_URL);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect(unexpectedHosts(externalRequests)).toEqual([]);
  });
});
