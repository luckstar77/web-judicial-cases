import { SEARCH_PARAMS } from '@/shared/constants/routes';

/*
 * 座標在「連結的查詢參數」與「瀏覽紀錄的 state」之間搬動用的小工具，以及全站啟動時整理網址列的 tidyAddressBar。
 * 啟動時就會用到，所以獨立成一個檔案、不相依地圖設定，免得把整個功能的常數拉進首頁的程式。
 */

/** 還沒驗證的座標寫法：來自連結的查詢參數，之後一律放在瀏覽紀錄的 state。 */
export interface RawPoint {
  lat: string | null;
  lng: string | null;
}

const POINT_STATE_KEY = 'geoPoint';
const isRawCoordinate = (value: unknown): value is string | null => value === null || typeof value === 'string';
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** 選定的位置放在瀏覽紀錄的 state：重新整理、上一頁都還在，但不會出現在網址上。 */
export const toPointState = (raw: RawPoint): Record<string, RawPoint> => ({ [POINT_STATE_KEY]: raw });

/** 瀏覽紀錄的 state 誰都能寫，讀的時候要確認形狀；不是座標就回傳 null。 */
export const readPointState = (state: unknown): RawPoint | null => {
  const stored = isRecord(state) ? state[POINT_STATE_KEY] : undefined;
  if (!isRecord(stored)) {
    return null;
  }
  const { lat, lng } = stored;
  return isRawCoordinate(lat) && isRawCoordinate(lng) ? { lat, lng } : null;
};

/** 連結上的 `?lat=&lng=`；沒有帶座標時回傳 null。只帶一半、寫錯的也收下，由頁面說明哪裡不對。 */
const readPointParams = (params: URLSearchParams): RawPoint | null => {
  const raw = { lat: params.get(SEARCH_PARAMS.lat), lng: params.get(SEARCH_PARAMS.lng) };
  return raw.lat === null && raw.lng === null ? null : raw;
};

/** react-router 把 `location.state` 存在瀏覽紀錄 state 的這個欄位裡 */
const ROUTER_STATE_KEY = 'usr';

/**
 * 全站啟動、建立 router 之前呼叫，整理網址列（不新增瀏覽紀錄）：
 * - 連結帶來的 `?lat=&lng=` 不分路徑，一律搬進同一筆瀏覽紀錄的 state。之後不論落在哪一頁、怎麼換頁或按上一頁，網址列都不會再出現座標。
 * - 其餘的查詢字串改成標準寫法，例如 `key%77ord=` 改成 `keyword=`。本站讀參數時會先解開名稱裡的編碼，
 *   GA 後台的資料遮蓋卻是照字面比對名稱；改成標準寫法後，本站讀得到的參數，遮蓋一定也比對得到。
 */
export const tidyAddressBar = (): void => {
  const address = new URL(window.location.href);
  // 讀、刪、改寫都用頁面之後讀參數的同一套解析（URLSearchParams），對「哪個是哪個參數」的判斷才不會不一致
  const params = new URLSearchParams(address.search);
  const linked = readPointParams(params);
  params.delete(SEARCH_PARAMS.lat);
  params.delete(SEARCH_PARAMS.lng);
  address.search = params.toString();
  try {
    // 給完整網址：只給路徑的話，`//path` 會被當成另一個網域而被瀏覽器拒絕
    window.history.replaceState(linked ? { [ROUTER_STATE_KEY]: toPointState(linked) } : window.history.state, '', address.href);
  } catch {
    // 瀏覽器不讓改網址時照常啟動，不能讓整站白畫面。留在網址上的座標由 GA 後台的資料遮蓋擋下（見 README）；
    // 查詢字串若因此不是標準寫法，這次載入不啟動 GA（見 analytics.ts）
  }
};
