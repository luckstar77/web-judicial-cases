import { describe, expect, it } from 'vitest';
import { formatCheckInterval, formatDateTime, formatDistance } from './format';

describe('formatDistance', () => {
  it.each([
    [0, '0 公尺'],
    [42, '42 公尺'],
    [999, '999 公尺'],
    [1000, '1 公里'],
    [1049, '1 公里'],
    [1250, '1.3 公里'],
    [9949, '9.9 公里'],
    [9960, '10 公里'],
    [12_345, '12 公里'],
    [123_456, '123 公里'],
  ])('%d m → %s', (meters, expected) => {
    expect(formatDistance(meters)).toBe(expected);
  });

  it('rounds fractional meters', () => {
    expect(formatDistance(149.6)).toBe('150 公尺');
  });
});

describe('formatDateTime', () => {
  it('formats in Taiwan time regardless of the runtime time zone', () => {
    expect(formatDateTime('2026-11-27T06:05:00.000Z')).toBe('2026/11/27 14:05');
  });

  it('crosses the date line into the next day in Taiwan time', () => {
    expect(formatDateTime('2026-11-27T16:30:00Z')).toBe('2026/11/28 00:30');
  });

  it('returns an empty string for invalid input', () => {
    expect(formatDateTime('not a date')).toBe('');
  });
});

describe('formatCheckInterval', () => {
  it('describes the automatic check frequency', () => {
    expect(formatCheckInterval(30)).toBe('每月');
    expect(formatCheckInterval(365)).toBe('每年');
    expect(formatCheckInterval(90)).toBe('每 3 個月');
    expect(formatCheckInterval(730)).toBe('每 2 年');
    expect(formatCheckInterval(7)).toBe('每 7 天');
    expect(formatCheckInterval(45)).toBe('每 45 天');
    expect(formatCheckInterval(1)).toBe('每天');
  });

  it.each([0, -30, Number.NaN, Number.POSITIVE_INFINITY])('falls back to a neutral word when the interval is not a usable number of days (%s)', (days) => {
    expect(formatCheckInterval(days)).toBe('定期');
  });
});
