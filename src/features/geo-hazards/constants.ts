import type { ActiveFaultCategory, LiquefactionLevel } from '@/shared/api/types';

/** 後端接受的座標範圍（docs/api-v1.md）；超出範圍回 40000，前端先擋。 */
export const COORDINATE_BOUNDS = {
  minLat: 20,
  maxLat: 27,
  minLng: 116,
  maxLng: 124,
} as const;

/** 選定的座標最多保留 6 位小數（約 0.1 公尺）；存進 history state 與顯示在畫面上都用這個精度。 */
export const COORDINATE_DECIMALS = 6;

/** 列出這個半徑內的活動斷層（後端預設值）。 */
export const NEARBY_FAULT_RADIUS_KM = 10;

export const GEO_HAZARD_STALE_TIME_MS = {
  /** 同一點的查詢結果：圖資每月／每年才確認一次 */
  lookup: 10 * 60_000,
  datasets: 10 * 60_000,
  /** 全臺斷層跡約 100～200KB、很少變動 */
  faultTraces: 60 * 60_000,
} as const;

export const GEO_HAZARD_DISCLAIMER =
  '本頁結果整理自政府公開圖資，僅供租屋、看房時初步參考，不代表個別建物的安全性；實際情形請以主管機關公告為準，必要時請洽專業技師評估。';

export const LIQUEFACTION_LEVEL_STYLES: Record<LiquefactionLevel, { color: string; textColor: string; fallbackLabel: string }> = {
  high: { color: '#D32F2F', textColor: '#FFFFFF', fallbackLabel: '高潛勢' },
  medium: { color: '#F9C80E', textColor: '#1A2027', fallbackLabel: '中潛勢' },
  low: { color: '#2E7D32', textColor: '#FFFFFF', fallbackLabel: '低潛勢' },
  unsurveyed: { color: '#E3E6EA', textColor: '#1A2027', fallbackLabel: '未調查區' },
};

/** 地圖圖例：官方液化潛勢圖配色（高＝紅、中＝黃、低＝綠）。 */
export const LIQUEFACTION_LEGEND: { level: Exclude<LiquefactionLevel, 'unsurveyed'>; label: string }[] = [
  { level: 'high', label: '高潛勢' },
  { level: 'medium', label: '中潛勢' },
  { level: 'low', label: '低潛勢' },
];

export const FAULT_CATEGORY_COLORS: Record<ActiveFaultCategory, string> = {
  first: '#7B1FA2',
  second: '#1565C0',
};

/** 合約說明：第一類＝一萬年內曾活動；第二類＝十萬年內曾活動。 */
export const FAULT_CATEGORY_HINTS: Record<ActiveFaultCategory, string> = {
  first: '一萬年內曾活動',
  second: '十萬年內曾活動',
};

export const FAULT_LEGEND: { category: ActiveFaultCategory; label: string }[] = [
  { category: 'first', label: '第一類活動斷層' },
  { category: 'second', label: '第二類活動斷層' },
];

/** 推測或隱伏的斷層跡畫成虛線。 */
export const INFERRED_FAULT_DASH = '6 6';

/** 手機上不要高到佔滿螢幕、讓人卡在地圖裡捲不出去 */
export const MAP_HEIGHT_PX = { xs: 320, md: 440 } as const;

export const MAP_CONFIG = {
  basemapUrl: 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}',
  basemapAttribution: '<a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener noreferrer">內政部國土測繪中心</a>',
  basemapMaxZoom: 20,
  liquefactionAttribution: '經濟部地質調查及礦業管理中心',
  /** 液化圖磚原生只到 z=18，z=19 回 404 */
  liquefactionMaxNativeZoom: 18,
  liquefactionOpacity: 0.55,
  /**
   * 官方液化潛勢圖磚的涵蓋範圍（臺灣本島；取自官方圖磚服務公布的範圍，2026-12 查得）。
   * 範圍外的圖磚官方一律回 404，所以不去要：少打官方伺服器，也不在 console 留錯誤。
   * 只影響地圖上的色塊，查詢結果不受影響；官方若把離島納入，再放寬這裡。
   */
  liquefactionBounds: [
    [21.8956, 120.0308],
    [25.3003, 122.0075],
  ] as [[number, number], [number, number]],
  minZoom: 6,
  maxZoom: 19,
  selectedZoom: 15,
  /** 預設視野：臺灣本島與澎湖 */
  defaultBounds: [
    [21.85, 119.3],
    [25.35, 122.05],
  ] as [[number, number], [number, number]],
  /** 可拖曳的範圍：涵蓋金門、馬祖、蘭嶼與綠島 */
  maxBounds: [
    [20.6, 117.6],
    [26.8, 123.2],
  ] as [[number, number], [number, number]],
  faultLineWeight: 3,
  /** 選定點：白底深色粗框，疊在紅／黃／綠的液化圖層上都看得清楚 */
  selectedRadius: 8,
  selectedWeight: 4,
  selectedColor: '#0E5E6F',
  selectedFill: '#FFFFFF',
} as const;
