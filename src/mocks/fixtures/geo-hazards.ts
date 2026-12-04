import type { ActiveFaultTrace, GeoHazardDataset, GeoPoint, LiquefactionLevel } from '@/shared/api/types';

/**
 * 地質風險假資料：位置與名稱參考真實斷層，但線形大幅簡化，只供 mock 模式與測試使用。
 */

const PROVIDER = '經濟部地質調查及礦業管理中心';
const OPEN_DATA_LICENSE = '政府資料開放授權條款－第1版';
const DAY_MS = 86_400_000;

export const FAULT_ZONE_HALF_WIDTH_METERS = 150;
export const DEFAULT_FAULT_RADIUS_KM = 10;
export const MAX_FAULT_RADIUS_KM = 100;

/**
 * mock 的液化圖磚主機：`.test` 是保留的頂級網域，不會解析到任何真實主機；圖磚由 MSW 回應（見 handlers.ts）。
 * 網址形狀比照後端回傳的 ArcGIS 樣板（`…/MapServer/tile/{z}/{y}/{x}`）。
 */
export const MOCK_LIQUEFACTION_TILE_ORIGIN = 'https://liquefaction-tiles.mock.test';
export const MOCK_LIQUEFACTION_TILE_URL_TEMPLATE = `${MOCK_LIQUEFACTION_TILE_ORIGIN}/arcgis/rest/services/mock/Soil/MapServer/tile/{z}/{y}/{x}`;

export const createGeoHazardDatasetFixtures = (now: Date): GeoHazardDataset[] => [
  {
    code: 'liquefaction',
    name: '土壤液化潛勢圖',
    provider: PROVIDER,
    license: OPEN_DATA_LICENSE,
    referenceUrl: 'https://liquefaction.gsmma.gov.tw',
    notice: '圖資以 100 公尺網格製作，供國土規劃與防災參考；個別基地的潛勢等級為初步評估結果，實際狀況以該基地的地質調查為準。',
    version: 'Soil_cgs_2026/Soil_20260921',
    tileUrlTemplate: MOCK_LIQUEFACTION_TILE_URL_TEMPLATE,
    featureCount: 3,
    checkedAt: new Date(now.getTime() - 2 * DAY_MS).toISOString(),
    dataChangedAt: new Date(now.getTime() - 60 * DAY_MS).toISOString(),
    nextCheckAt: new Date(now.getTime() + 28 * DAY_MS).toISOString(),
    checkIntervalDays: 30,
    isAvailable: true,
    isLastSyncFailed: false,
  },
  {
    code: 'active_fault',
    name: '臺灣活動斷層分布圖',
    provider: PROVIDER,
    license: OPEN_DATA_LICENSE,
    referenceUrl: 'https://www.geologycloud.tw',
    notice: '斷層位置依比例尺二萬五千分之一的活動斷層分布圖，距離為估算值；是否位於活動斷層地質敏感區以主管機關公告為準。',
    version: '2024',
    featureCount: 6,
    checkedAt: new Date(now.getTime() - 10 * DAY_MS).toISOString(),
    dataChangedAt: new Date(now.getTime() - 200 * DAY_MS).toISOString(),
    nextCheckAt: new Date(now.getTime() + 355 * DAY_MS).toISOString(),
    checkIntervalDays: 365,
    isAvailable: true,
    isLastSyncFailed: false,
  },
];

const CATEGORY_LABELS = { first: '第一類', second: '第二類' } as const;
const CERTAINTY_LABELS = { observed: '觀察', inferred: '推測或隱伏' } as const;

const trace = (
  name: string,
  category: ActiveFaultTrace['category'],
  certainty: ActiveFaultTrace['certainty'],
  lines: ActiveFaultTrace['lines'],
): ActiveFaultTrace => ({
  name,
  category,
  categoryLabel: CATEGORY_LABELS[category],
  certainty,
  certaintyLabel: CERTAINTY_LABELS[certainty],
  lines,
});

/**
 * 斷層跡（`[lng, lat]`）。山腳斷層經過 (25.08, 121.5)，可用來觸發「距斷層跡 150 公尺內」。
 * 和真實圖資一樣，同一條斷層依線條樣式（分類＋確定程度）拆成多筆：山腳斷層南段為推測、北段為觀察。
 */
export const FAULT_TRACE_FIXTURES: ActiveFaultTrace[] = [
  trace('山腳斷層', 'first', 'inferred', [
    [
      [121.45, 25.0],
      [121.5, 25.08],
      [121.53, 25.15],
    ],
  ]),
  trace('山腳斷層', 'first', 'observed', [
    [
      [121.53, 25.15],
      [121.55, 25.22],
    ],
  ]),
  trace('新城斷層', 'second', 'inferred', [
    [
      [120.95, 24.72],
      [121.02, 24.76],
      [121.08, 24.8],
    ],
  ]),
  trace('車籠埔斷層', 'first', 'observed', [
    [
      [120.6, 23.75],
      [120.68, 23.95],
    ],
    [
      [120.69, 23.97],
      [120.72, 24.1],
      [120.75, 24.25],
    ],
  ]),
  trace('新化斷層', 'first', 'observed', [
    [
      [120.3, 23.03],
      [120.36, 23.04],
    ],
  ]),
  trace('旗山斷層', 'second', 'observed', [
    [
      [120.4, 22.65],
      [120.45, 22.78],
      [120.5, 22.9],
    ],
  ]),
  trace('米崙斷層', 'first', 'observed', [
    [
      [121.6, 23.98],
      [121.63, 24.05],
    ],
  ]),
];

export interface LiquefactionZoneFixture {
  level: Exclude<LiquefactionLevel, 'unsurveyed'>;
  surveyYear: string;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/** 依座標決定液化等級：臺北東區＝高、板橋＝中、高雄前鎮＝低，其他地方＝未調查區。 */
export const LIQUEFACTION_ZONE_FIXTURES: LiquefactionZoneFixture[] = [
  { level: 'high', surveyYear: '2026', minLat: 25.02, maxLat: 25.09, minLng: 121.5, maxLng: 121.6 },
  { level: 'medium', surveyYear: '2026', minLat: 24.99, maxLat: 25.03, minLng: 121.43, maxLng: 121.5 },
  { level: 'low', surveyYear: '2025', minLat: 22.55, maxLat: 22.7, minLng: 120.25, maxLng: 120.36 },
];

export const LIQUEFACTION_LEVEL_TEXT: Record<LiquefactionLevel, { label: string; description: string }> = {
  high: { label: '高潛勢', description: '強震時發生土壤液化的可能性較高，建議先確認建物屋齡、樓層與基礎型式，必要時請專業技師評估。' },
  medium: { label: '中潛勢', description: '強震時可能發生土壤液化，建議先確認建物屋齡、樓層與基礎型式，必要時請專業技師評估。' },
  low: { label: '低潛勢', description: '發生土壤液化的可能性很小、甚至沒有。' },
  unsurveyed: { label: '未調查區', description: '不在官方調查範圍內；未調查區包含山區、臺地、海埔新生地、河岸兩側及面積較小的平地等。' },
};

export const findLiquefactionZone = ({ lat, lng }: GeoPoint): LiquefactionZoneFixture | undefined =>
  LIQUEFACTION_ZONE_FIXTURES.find((zone) => lat >= zone.minLat && lat <= zone.maxLat && lng >= zone.minLng && lng <= zone.maxLng);

// ---------- 液化圖磚 ----------

/** 1×1 的 PNG：高＝紅、中＝黃、低＝綠、不在調查範圍＝透明。 */
export const LIQUEFACTION_TILE_PNG_BASE64: Record<LiquefactionZoneFixture['level'] | 'none', string> = {
  high: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  medium: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4/5/hPwAH/QL+ppTFtAAAAABJRU5ErkJggg==',
  low: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMI/c/wHwAFVQJUQGyOhAAAAABJRU5ErkJggg==',
  none: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=',
};

export interface TileCoordinates {
  z: number;
  x: number;
  y: number;
}

const TILE_PATH_PATTERN = /\/tile\/(\d+)\/(\d+)\/(\d+)$/;
const FULL_CIRCLE_DEGREES = 360;
const HALF_CIRCLE_DEGREES = 180;
const toRadians = (degrees: number): number => (degrees * Math.PI) / HALF_CIRCLE_DEGREES;
const toDegrees = (radians: number): number => (radians * HALF_CIRCLE_DEGREES) / Math.PI;

/** 解析 ArcGIS 的圖磚路徑（順序是 z / y / x）。 */
export const parseTilePath = (pathname: string): TileCoordinates | undefined => {
  const match = TILE_PATH_PATTERN.exec(pathname);
  return match ? { z: Number(match[1]), y: Number(match[2]), x: Number(match[3]) } : undefined;
};

/** 座標所在的圖磚（Web Mercator，和線上地圖通用的切法相同）。 */
export const toTileCoordinates = ({ lat, lng }: GeoPoint, zoom: number): TileCoordinates => {
  const tileCount = 2 ** zoom;
  const latRadians = toRadians(lat);
  return {
    z: zoom,
    x: Math.floor(((lng + HALF_CIRCLE_DEGREES) / FULL_CIRCLE_DEGREES) * tileCount),
    y: Math.floor(((1 - Math.log(Math.tan(latRadians) + 1 / Math.cos(latRadians)) / Math.PI) / 2) * tileCount),
  };
};

/** 圖磚中心點的座標；mock 以它決定整張圖磚的顏色（放大到看得出街區時才大致準確，足夠示意）。 */
export const toTileCentre = ({ z, x, y }: TileCoordinates): GeoPoint => {
  const tileCount = 2 ** z;
  return {
    lat: toDegrees(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / tileCount)))),
    lng: ((x + 0.5) / tileCount) * FULL_CIRCLE_DEGREES - HALF_CIRCLE_DEGREES,
  };
};

// ---------- Nominatim ----------

export interface NominatimPlaceFixture {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
}

const place = (placeId: number, lat: number, lon: number, displayName: string): NominatimPlaceFixture => ({
  place_id: placeId,
  lat: String(lat),
  lon: String(lon),
  display_name: displayName,
});

const TAIPEI_101 = place(1001, 25.033964, 121.564468, '台北101, 7, 信義路五段, 西村里, 信義區, 臺北市, 11049, 臺灣');
const BANQIAO_STATION = place(1002, 25.0143, 121.4635, '板橋車站, 縣民大道二段, 新民里, 板橋區, 新北市, 22041, 臺灣');
const TAIPEI_STATION = place(1003, 25.0478, 121.517, '臺北車站, 北平西路, 黎明里, 中正區, 臺北市, 10041, 臺灣');
const KAOHSIUNG_STATION = place(1004, 22.6394, 120.3025, '高雄車站, 建國二路, 三民區, 高雄市, 807, 臺灣');
const ZHONGSHAN_2ND_ROAD = place(1005, 22.6115, 120.3005, '中山二路, 前鎮區, 高雄市, 806, 臺灣');
const CITY_HALL_ROAD = place(1006, 25.0375, 121.5637, '市府路, 信義區, 臺北市, 110, 臺灣');

/**
 * 查詢字串（`台` 一律視為 `臺`）→ 結果。
 * `臺北市信義區市府路1號` 刻意查無結果、去掉門牌的 `臺北市信義區市府路` 才找得到，模擬 Nominatim 沒有門牌資料。
 */
export const NOMINATIM_FIXTURES: Record<string, NominatimPlaceFixture[]> = {
  臺北101: [TAIPEI_101],
  板橋車站: [BANQIAO_STATION],
  車站: [TAIPEI_STATION, BANQIAO_STATION, KAOHSIUNG_STATION],
  高雄市前鎮區中山二路: [ZHONGSHAN_2ND_ROAD],
  臺北市信義區市府路: [CITY_HALL_ROAD],
};

export const normalizeNominatimQuery = (query: string): string => query.trim().replace(/台/g, '臺');
