import { describe, expect, it } from 'vitest';
import { formatPoint, isWithinBounds, parseRawPoint, roundCoordinate, toLatLngs, toRawPoint } from './coordinates';

const TAIPEI_101 = { lat: 25.033964, lng: 121.564468 };

describe('roundCoordinate', () => {
  it('keeps at most 6 decimals', () => {
    expect(roundCoordinate(25.0339641234)).toBe(25.033964);
    expect(roundCoordinate(121.5644687)).toBe(121.564469);
  });

  it('does not add trailing zeros', () => {
    expect(String(roundCoordinate(25.5))).toBe('25.5');
  });
});

describe('isWithinBounds', () => {
  it.each([
    [TAIPEI_101, true],
    [{ lat: 20, lng: 116 }, true],
    [{ lat: 27, lng: 124 }, true],
    [{ lat: 19.99, lng: 121 }, false],
    [{ lat: 27.01, lng: 121 }, false],
    [{ lat: 25, lng: 115.99 }, false],
    [{ lat: 25, lng: 124.01 }, false],
    [{ lat: 35.68, lng: 139.76 }, false],
  ])('%o → %s', (point, expected) => {
    expect(isWithinBounds(point)).toBe(expected);
  });
});

describe('parseRawPoint', () => {
  /** 一筆還沒驗證的座標寫法，寫成 `lat=…&lng=…` 比較好讀 */
  const parse = (search: string) => {
    const params = new URLSearchParams(search);
    return parseRawPoint(search === '' ? null : { lat: params.get('lat'), lng: params.get('lng') });
  };

  it('returns empty when neither lat nor lng is present', () => {
    expect(parse('')).toEqual({ status: 'empty' });
  });

  it('parses and rounds a valid point', () => {
    expect(parse('lat=25.0339641234&lng=121.564468')).toEqual({ status: 'valid', point: { lat: 25.033964, lng: 121.564468 } });
  });

  it('accepts integers and negative-free decimals', () => {
    expect(parse('lat=23&lng=121')).toEqual({ status: 'valid', point: { lat: 23, lng: 121 } });
  });

  it.each(['lat=25', 'lng=121', 'lat=abc&lng=121', 'lat=&lng=121', 'lat=1e1&lng=121', 'lat=25.0&lng=Infinity', 'lat=0x19&lng=121', 'lat= 25&lng=121'])(
    'rejects malformed params: %s',
    (search) => {
      expect(parse(search)).toEqual({ status: 'invalid' });
    },
  );

  it('flags a point outside the supported range', () => {
    expect(parse('lat=35.68&lng=139.76')).toEqual({ status: 'out-of-range', point: { lat: 35.68, lng: 139.76 } });
  });
});

describe('toRawPoint', () => {
  it('writes rounded lat / lng', () => {
    expect(toRawPoint({ lat: 25.0339641234, lng: 121.5644 })).toEqual({ lat: '25.033964', lng: '121.5644' });
  });
});

describe('formatPoint', () => {
  it('formats as "lat, lng" with 6 decimals', () => {
    expect(formatPoint({ lat: 25.5, lng: 121 })).toBe('25.500000, 121.000000');
  });
});

describe('toLatLngs', () => {
  it('swaps the API order [lng, lat] into the [lat, lng] order Leaflet draws with', () => {
    expect(
      toLatLngs([
        [121.5, 25.08],
        [121.53, 25.15],
      ]),
    ).toEqual([
      [25.08, 121.5],
      [25.15, 121.53],
    ]);
  });
});
