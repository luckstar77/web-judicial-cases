import type { GeoPoint } from '@/shared/api/types';
import { isWithinBounds, roundPoint } from './coordinates';

/**
 * 地址／地標轉座標。所有第三方地理編碼都包在這個模組後面：日後改用 TGOS 或 Google，只需要改這個檔案。
 *
 * 目前使用 OpenStreetMap Nominatim，須遵守其使用政策（https://operations.osmfoundation.org/policies/nominatim/）：
 * - 只在使用者送出時查詢，不可做逐字 autocomplete。
 * - 同一使用者每秒最多 1 個請求。
 * - 頁面上要標示資料來源（© OpenStreetMap contributors）。
 */

export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

export const GEOCODER_ATTRIBUTION = {
  providerName: 'OpenStreetMap',
  copyright: '© OpenStreetMap contributors',
  copyrightUrl: 'https://www.openstreetmap.org/copyright',
} as const;

/** 政策上限是每秒 1 次，多留 0.1 秒緩衝。 */
export const GEOCODER_MIN_INTERVAL_MS = 1100;
export const GEOCODER_TIMEOUT_MS = 10_000;
const RESULT_LIMIT = 5;

const SEARCH_PARAMS = {
  format: 'jsonv2',
  countrycodes: 'tw',
  limit: String(RESULT_LIMIT),
  'accept-language': 'zh-TW',
} as const;

const DIGITS = '[0-9０-９]+';
/** `…號` 及其後（含 `5之1號`、`99號之3`、`2號12F`）。 */
const HOUSE_NUMBER_PATTERN = new RegExp(`\\s*${DIGITS}\\s*(?:之\\s*${DIGITS})?\\s*號.*$`);
/** 沒寫「號」的樓層（`12樓`、`12F`）。 */
const FLOOR_PATTERN = new RegExp(`\\s*${DIGITS}\\s*(?:樓|[fF])$`);
/** 沒寫「號」的 `49之2`。 */
const SUB_NUMBER_PATTERN = new RegExp(`\\s*${DIGITS}\\s*之\\s*${DIGITS}$`);
const TRAILING_SEPARATORS = /[\s,，、]+$/;

/**
 * 去掉門牌號碼、樓層：Nominatim 在臺灣多半沒有門牌資料，含門牌的地址會查無結果，
 * 去掉門牌後通常能定位到所在路段。沒有可去掉的部分（或去掉後是空字串）時回傳 null。
 */
export const stripHouseNumber = (query: string): string | null => {
  const trimmed = query.trim();
  const stripped = [HOUSE_NUMBER_PATTERN, FLOOR_PATTERN, SUB_NUMBER_PATTERN]
    .reduce((text, pattern) => text.replace(pattern, ''), trimmed)
    .replace(TRAILING_SEPARATORS, '');
  return stripped && stripped !== trimmed ? stripped : null;
};

export interface GeocodeResult {
  id: string;
  label: string;
  point: GeoPoint;
}

/** exact：照原字串找到；street：去掉門牌後才找到（只定位到路段）；none：找不到。 */
export type GeocodeMatch = 'exact' | 'street' | 'none';

export interface GeocodeOutcome {
  match: GeocodeMatch;
  /** 實際查到結果的查詢字串 */
  query: string;
  results: GeocodeResult[];
}

export type GeocoderErrorKind = 'timeout' | 'network' | 'http' | 'invalid-response' | 'aborted';

export class GeocoderError extends Error {
  readonly kind: GeocoderErrorKind;

  constructor(kind: GeocoderErrorKind, message: string = kind) {
    super(message);
    this.name = 'GeocoderError';
    this.kind = kind;
  }
}

export const isGeocoderError = (error: unknown): error is GeocoderError => error instanceof GeocoderError;

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

interface GeocoderOptions {
  fetchFn?: FetchFn;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
}

interface NominatimItem {
  place_id?: unknown;
  lat?: unknown;
  lon?: unknown;
  display_name?: unknown;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const toResult = (item: NominatimItem, index: number): GeocodeResult | null => {
  const lat = typeof item.lat === 'string' ? Number(item.lat) : Number.NaN;
  const lng = typeof item.lon === 'string' ? Number(item.lon) : Number.NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || typeof item.display_name !== 'string') {
    return null;
  }
  const point = roundPoint({ lat, lng });
  if (!isWithinBounds(point)) {
    return null;
  }
  return { id: String(item.place_id ?? index), label: item.display_name, point };
};

const buildUrl = (query: string): string => {
  const params = new URLSearchParams({ q: query, ...SEARCH_PARAMS });
  return `${NOMINATIM_SEARCH_URL}?${params.toString()}`;
};

export const createGeocoder = ({
  fetchFn = (input, init) => fetch(input, init),
  now = () => Date.now(),
  sleep = defaultSleep,
  timeoutMs = GEOCODER_TIMEOUT_MS,
}: GeocoderOptions = {}) => {
  let nextAllowedAt = 0;

  /** 先同步預約時段再等待，同時送出的兩次查詢也不會擠在同一秒內。 */
  const waitForSlot = async () => {
    const start = Math.max(now(), nextAllowedAt);
    nextAllowedAt = start + GEOCODER_MIN_INTERVAL_MS;
    const wait = start - now();
    if (wait > 0) {
      await sleep(wait);
    }
  };

  const request = async (query: string, signal?: AbortSignal): Promise<GeocodeResult[]> => {
    await waitForSlot();
    if (signal?.aborted) {
      throw new GeocoderError('aborted');
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const forwardAbort = () => controller.abort();
    signal?.addEventListener('abort', forwardAbort);
    /** 逾時與呼叫端取消可能發生在連線階段，也可能發生在讀取回應內容時，兩處都要分得出來 */
    const failureOf = (fallback: GeocoderErrorKind): GeocoderError => {
      if (timedOut) {
        return new GeocoderError('timeout');
      }
      return new GeocoderError(signal?.aborted ? 'aborted' : fallback);
    };
    try {
      let response: Response;
      try {
        // 刻意不帶任何自訂 header、也不帶 cookie：避免把登入 token 或個資送給第三方，也不觸發 CORS preflight
        response = await fetchFn(buildUrl(query), { signal: controller.signal, credentials: 'omit' });
      } catch {
        throw failureOf('network');
      }
      if (!response.ok) {
        throw new GeocoderError('http', `HTTP ${response.status}`);
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw failureOf('invalid-response');
      }
      if (!Array.isArray(body)) {
        throw new GeocoderError('invalid-response');
      }
      return (body as NominatimItem[]).map(toResult).filter((item): item is GeocodeResult => item !== null);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forwardAbort);
    }
  };

  const search = async (rawQuery: string, signal?: AbortSignal): Promise<GeocodeOutcome> => {
    const query = rawQuery.trim();
    const results = await request(query, signal);
    if (results.length > 0) {
      return { match: 'exact', query, results };
    }
    const streetQuery = stripHouseNumber(query);
    if (!streetQuery) {
      return { match: 'none', query, results: [] };
    }
    const streetResults = await request(streetQuery, signal);
    if (streetResults.length > 0) {
      return { match: 'street', query: streetQuery, results: streetResults };
    }
    return { match: 'none', query, results: [] };
  };

  return { search };
};

export type Geocoder = ReturnType<typeof createGeocoder>;

/** 全站共用一個實例，節流狀態才會跨元件生效。 */
export const geocoder = createGeocoder();
