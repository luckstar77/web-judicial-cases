import { IS_API_MOCK, IS_PRODUCTION } from '@/shared/constants/env';
import { DEFAULT_TITLE, GA_MEASUREMENT_ID } from '@/shared/constants/site';

const GTAG_SCRIPT_URL = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
const PAGE_VIEW_EVENT = 'page_view';

type GtagArgs = [command: string, ...params: unknown[]];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: GtagArgs) => void;
  }
}

const isEnabled = (): boolean => IS_PRODUCTION && !IS_API_MOCK;

/**
 * 網址列的查詢字串是不是標準寫法。啟動時 `tidyAddressBar` 已經改寫過，正常情況下一定是；
 * 不是的話代表瀏覽器沒讓改成（例如網址過長），這時 GA 後台的資料遮蓋可能比對不到本站讀得到的參數，
 * 所以那一次載入不啟動 GA：寧可少記一次，也不把遮蓋不到的網址送出去。
 */
const isQueryInStandardForm = (): boolean => window.location.search.slice(1) === new URLSearchParams(window.location.search).toString();

/**
 * 來源頁只取到網站為止（和瀏覽器預設交給別站的內容相同）。
 * 來源頁的網址是別人的，路徑裡可能有不該轉交給 GA 的內容，而 GA 後台的資料遮蓋只處理查詢參數。
 */
const referrerSite = (): string => {
  try {
    const { protocol, host } = new URL(document.referrer);
    return `${protocol}//${host}/`;
  } catch {
    // 沒有來源頁（直接開啟）時 `new URL('')` 會拋錯。這段在網站啟動時執行，任何情況都不能讓它中斷
    return '';
  }
};

/**
 * 只在 production 載入 Google Analytics（沿用舊站 gtag ID）；只會載入一次。
 * 換頁由本站送（`send_page_view: false`），GA 後台的「頁面根據瀏覽器記錄事件而變更」要保持關閉，否則每次站內換頁會算兩次。
 * 後台還有資料遮蓋等幾項設定，都不在這個 repo 裡，見 README「Google Analytics 的設定」。
 */
export const initAnalytics = (): void => {
  if (!isEnabled() || window.gtag || !isQueryInStandardForm()) {
    return;
  }
  window.dataLayer = window.dataLayer ?? [];
  // gtag 需要推入 arguments 物件（不可用陣列），因此使用 function 而非箭頭函式
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  window.gtag('js', new Date());
  // 先給網站的標題。GA 手上沒有標題時會去讀分頁標題，而頁面還沒回報自己的標題之前就可能有事件送出
  // （Safari 載入時可能先送一筆捲動事件），那時分頁標題可能已經換成含搜尋字的那一個
  window.gtag('set', { page_title: DEFAULT_TITLE });
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false, page_referrer: referrerSite() });
  const script = document.createElement('script');
  script.async = true;
  script.src = GTAG_SCRIPT_URL;
  document.head.appendChild(script);
};

/**
 * 之後送出的每一筆事件都帶這個頁面標題（gtag 的 `set`）。
 * 分頁標題可能含使用者輸入的字（搜尋的姓名、電話、身分證）或網友自己寫的標題，那些不送給 GA。
 * 只在 `page_view` 上給標題不夠：捲動、點擊、表單這些 GA 自動送的事件會各自去讀分頁標題。
 */
export const reportPageTitle = (title: string): void => {
  if (!isEnabled()) {
    return;
  }
  window.gtag?.('set', { page_title: title });
};

/**
 * 送一筆 `page_view`。`page` 是路徑加查詢字串，不含 `#` 之後的部分（GA 的資料遮蓋不處理 `#` 之後）。
 * 標題不在這裡給，用的是 `reportPageTitle` 先前給的那一個。
 */
export const trackPageView = (page: string): void => {
  if (!isEnabled()) {
    return;
  }
  window.gtag?.('event', PAGE_VIEW_EVENT, { page_path: page, page_location: `${window.location.origin}${page}` });
};
