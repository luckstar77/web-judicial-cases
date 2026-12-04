import type { GeoPoint } from '@/shared/api/types';
import { isWithinBounds, roundPoint } from './coordinates';

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 60_000,
};

const ERROR_CODES = {
  permissionDenied: 1,
  positionUnavailable: 2,
  timeout: 3,
} as const;

export type GeolocationErrorKind = 'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'out-of-range';

export const GEOLOCATION_ERROR_MESSAGES: Record<GeolocationErrorKind, string> = {
  unsupported: '這個瀏覽器不支援定位，請改用地址搜尋或在地圖上點選。',
  denied: '無法取得位置：定位權限未開啟。請在瀏覽器設定允許定位，或改用地址搜尋。',
  unavailable: '目前無法取得位置，請稍後再試，或改用地址搜尋。',
  timeout: '定位逾時，請到訊號較好的地方再試一次，或改用地址搜尋。',
  'out-of-range': '你目前的位置不在臺灣的查詢範圍內，請改用地址搜尋或在地圖上點選。',
};

export class GeolocationError extends Error {
  readonly kind: GeolocationErrorKind;

  constructor(kind: GeolocationErrorKind) {
    super(GEOLOCATION_ERROR_MESSAGES[kind]);
    this.name = 'GeolocationError';
    this.kind = kind;
  }
}

const toErrorKind = (code: number): GeolocationErrorKind => {
  if (code === ERROR_CODES.permissionDenied) {
    return 'denied';
  }
  if (code === ERROR_CODES.timeout) {
    return 'timeout';
  }
  return 'unavailable';
};

const getDefaultGeolocation = (): Geolocation | undefined => (typeof navigator === 'undefined' ? undefined : navigator.geolocation);

/** 取得目前位置；不支援、拒絕授權、逾時或不在臺灣範圍內都以 GeolocationError 拒絕。 */
export const getCurrentPoint = (geolocation: Geolocation | null | undefined = getDefaultGeolocation()): Promise<GeoPoint> =>
  new Promise((resolve, reject) => {
    if (!geolocation) {
      reject(new GeolocationError('unsupported'));
      return;
    }
    geolocation.getCurrentPosition(
      (position) => {
        const point = roundPoint({ lat: position.coords.latitude, lng: position.coords.longitude });
        if (!isWithinBounds(point)) {
          reject(new GeolocationError('out-of-range'));
          return;
        }
        resolve(point);
      },
      (error) => reject(new GeolocationError(toErrorKind(error.code))),
      POSITION_OPTIONS,
    );
  });
