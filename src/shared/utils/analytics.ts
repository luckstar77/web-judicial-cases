import { IS_API_MOCK, IS_PRODUCTION } from '@/shared/constants/env';
import { GA_MEASUREMENT_ID } from '@/shared/constants/site';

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
 * 後台還設了資料遮蓋；兩項設定都不在這個 repo 裡，見 README「Google Analytics 的設定」。
 */
export const initAnalytics = (): void => {
  if (!isEnabled() || window.gtag) {
    return;
  }
  window.dataLayer = window.dataLayer ?? [];
  // gtag 需要推入 arguments 物件（不可用陣列），因此使用 function 而非箭頭函式
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false, page_referrer: referrerSite() });
  const script = document.createElement('script');
  script.async = true;
  script.src = GTAG_SCRIPT_URL;
  document.head.appendChild(script);
};

/** 送一筆 `page_view`，內容是網址列目前的路徑與查詢字串；`#` 之後的部分不送（GA 的資料遮蓋不處理 `#` 之後）。 */
export const trackPageView = (): void => {
  if (!isEnabled()) {
    return;
  }
  const { origin, pathname, search } = window.location;
  window.gtag?.('event', PAGE_VIEW_EVENT, { page_path: `${pathname}${search}`, page_location: `${origin}${pathname}${search}`, page_title: document.title });
};
