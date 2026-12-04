import { describe, expect, it, vi } from 'vitest';
import { GEOLOCATION_ERROR_MESSAGES, getCurrentPoint } from './geolocation';

const PERMISSION_DENIED = 1;
const POSITION_UNAVAILABLE = 2;
const TIMEOUT = 3;

const positionAt = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } }) as GeolocationPosition;

const geolocationWith = (handler: (success: PositionCallback, failure: PositionErrorCallback) => void): Geolocation =>
  ({
    getCurrentPosition: vi.fn((success: PositionCallback, failure?: PositionErrorCallback | null) => handler(success, failure ?? (() => undefined))),
  }) as unknown as Geolocation;

const failWith = (code: number) =>
  geolocationWith((_success, failure) => failure({ code, message: '', PERMISSION_DENIED, POSITION_UNAVAILABLE, TIMEOUT } as GeolocationPositionError));

describe('getCurrentPoint', () => {
  it('resolves the rounded position', async () => {
    const geolocation = geolocationWith((success) => success(positionAt(25.0339641234, 121.5644681234)));

    await expect(getCurrentPoint(geolocation)).resolves.toEqual({ lat: 25.033964, lng: 121.564468 });
    expect(geolocation.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ timeout: expect.any(Number) }),
    );
  });

  it('rejects when geolocation is not supported', async () => {
    await expect(getCurrentPoint(null)).rejects.toMatchObject({ kind: 'unsupported' });
  });

  it.each([
    [PERMISSION_DENIED, 'denied'],
    [POSITION_UNAVAILABLE, 'unavailable'],
    [TIMEOUT, 'timeout'],
  ])('maps error code %d to %s', async (code, kind) => {
    await expect(getCurrentPoint(failWith(code))).rejects.toMatchObject({ kind });
  });

  it('rejects a position outside Taiwan', async () => {
    const geolocation = geolocationWith((success) => success(positionAt(35.68, 139.76)));

    await expect(getCurrentPoint(geolocation)).rejects.toMatchObject({ kind: 'out-of-range' });
  });

  it('has a Traditional Chinese message for every error kind', () => {
    Object.values(GEOLOCATION_ERROR_MESSAGES).forEach((message) => expect(message).toMatch(/[一-鿿]/));
  });
});
