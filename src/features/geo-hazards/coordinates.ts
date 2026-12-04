import type { GeoPoint } from '@/shared/api/types';
import { COORDINATE_BOUNDS, COORDINATE_DECIMALS } from './constants';
import type { RawPoint } from './point-link';

/** 只接受一般十進位寫法，排除 `1e1`、`0x19`、`Infinity`、前後空白等 Number() 會放行的格式。 */
const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;
const ROUNDING_FACTOR = 10 ** COORDINATE_DECIMALS;

type PointParseResult = { status: 'empty' } | { status: 'invalid' } | { status: 'out-of-range'; point: GeoPoint } | { status: 'valid'; point: GeoPoint };

export const roundCoordinate = (value: number): number => Math.round(value * ROUNDING_FACTOR) / ROUNDING_FACTOR;

export const roundPoint = (point: GeoPoint): GeoPoint => ({ lat: roundCoordinate(point.lat), lng: roundCoordinate(point.lng) });

export const isWithinBounds = ({ lat, lng }: GeoPoint): boolean =>
  lat >= COORDINATE_BOUNDS.minLat && lat <= COORDINATE_BOUNDS.maxLat && lng >= COORDINATE_BOUNDS.minLng && lng <= COORDINATE_BOUNDS.maxLng;

const parseCoordinate = (value: string | null): number | null => (value !== null && DECIMAL_PATTERN.test(value) ? Number(value) : null);

/** 驗證座標寫法；`null` 代表還沒選位置。 */
export const parseRawPoint = (raw: RawPoint | null): PointParseResult => {
  if (!raw || (raw.lat === null && raw.lng === null)) {
    return { status: 'empty' };
  }
  const lat = parseCoordinate(raw.lat);
  const lng = parseCoordinate(raw.lng);
  if (lat === null || lng === null) {
    return { status: 'invalid' };
  }
  const point = roundPoint({ lat, lng });
  return isWithinBounds(point) ? { status: 'valid', point } : { status: 'out-of-range', point };
};

export const toRawPoint = (point: GeoPoint): RawPoint => {
  const rounded = roundPoint(point);
  return { lat: String(rounded.lat), lng: String(rounded.lng) };
};

/** API 的折線是 `[lng, lat]`，Leaflet 畫線要 `[lat, lng]`。 */
export const toLatLngs = (line: number[][]): [number, number][] => line.map(([lng, lat]) => [lat, lng]);

export const formatPoint = ({ lat, lng }: GeoPoint): string => `${lat.toFixed(COORDINATE_DECIMALS)}, ${lng.toFixed(COORDINATE_DECIMALS)}`;
