import { beforeEach, describe, expect, it } from 'vitest';
import { authApi } from '@/features/auth/api';
import { geoHazardsApi } from '@/features/geo-hazards/api';
import { NOMINATIM_SEARCH_URL } from '@/features/geo-hazards/geocoder';
import { API_CODES } from '@/shared/constants/api';
import { TOKEN_STORAGE_KEY } from '@/shared/constants/storage-keys';
import { createMockDb, type MockDb } from './db';
import { DEMO_USER } from './fixtures/users';
import { createHandlers, createMockAccessToken } from './handlers';
import { server } from './server';
import { LIQUEFACTION_TILE_PNG_BASE64, MOCK_LIQUEFACTION_TILE_URL_TEMPLATE, toTileCoordinates } from './fixtures/geo-hazards';

describe('mock API (MSW handlers)', () => {
  beforeEach(() => {
    server.use(...createHandlers({ db: createMockDb() }));
    window.localStorage.setItem(TOKEN_STORAGE_KEY, createMockAccessToken(DEMO_USER.phone));
  });

  it('returns hasPassword in the profile', async () => {
    await expect(authApi.getMe()).resolves.toMatchObject({ uid: DEMO_USER.uid, hasPassword: true });
  });

  it('rejects a password change without the correct current password (40101)', async () => {
    await expect(authApi.updateMe({ password: 'brand-new-pass-1' })).rejects.toMatchObject({ code: API_CODES.invalidCredentials });
    await expect(authApi.updateMe({ password: 'brand-new-pass-1', currentPassword: 'wrong-pass' })).rejects.toMatchObject({
      code: API_CODES.invalidCredentials,
    });
  });

  it('does not apply other fields when the password change is rejected', async () => {
    await expect(authApi.updateMe({ displayName: '不該被改', password: 'brand-new-pass-1' })).rejects.toBeDefined();

    await expect(authApi.getMe()).resolves.toMatchObject({ displayName: DEMO_USER.displayName });
  });

  it('revokes previously issued tokens after a password change', async () => {
    const oldToken = window.localStorage.getItem(TOKEN_STORAGE_KEY) ?? '';

    const result = await authApi.updateMe({ password: 'brand-new-pass-1', currentPassword: DEMO_USER.password });

    expect(result.accessToken).not.toBe(oldToken);
    window.localStorage.setItem(TOKEN_STORAGE_KEY, oldToken);
    await expect(authApi.getMe()).rejects.toMatchObject({ code: API_CODES.unauthorized, httpStatus: 401 });
    window.localStorage.setItem(TOKEN_STORAGE_KEY, result.accessToken);
    await expect(authApi.getMe()).resolves.toMatchObject({ uid: DEMO_USER.uid });
  });
});

describe('mock API: geo hazards', () => {
  const TAIPEI_101 = { lat: 25.033964, lng: 121.564468 };
  const ON_SHANJIAO_FAULT = { lat: 25.08, lng: 121.5 };
  const MOUNTAINS = { lat: 23.5, lng: 121.0 };
  let db: MockDb;

  beforeEach(() => {
    db = createMockDb();
    server.use(...createHandlers({ db }));
  });

  const markUnavailable = (code: 'liquefaction' | 'active_fault') => {
    db.geoHazardDatasets.forEach((dataset) => {
      if (dataset.code === code) {
        dataset.isAvailable = false;
      }
    });
  };

  it('returns a liquefaction level that depends on the coordinates', async () => {
    await expect(geoHazardsApi.getLiquefaction(TAIPEI_101)).resolves.toMatchObject({ level: 'high', label: '高潛勢', surveyYear: '2026' });
    await expect(geoHazardsApi.getLiquefaction({ lat: 25.0143, lng: 121.4635 })).resolves.toMatchObject({ level: 'medium' });
    await expect(geoHazardsApi.getLiquefaction({ lat: 22.6115, lng: 120.3005 })).resolves.toMatchObject({ level: 'low' });
    const unsurveyed = await geoHazardsApi.getLiquefaction(MOUNTAINS);
    expect(unsurveyed).toMatchObject({ level: 'unsurveyed', label: '未調查區', dataset: { code: 'liquefaction' } });
    expect(unsurveyed).not.toHaveProperty('surveyYear');
  });

  it('returns the nearest fault, the faults within the radius and the fault-zone flag', async () => {
    const nearTaipei = await geoHazardsApi.getActiveFaults(TAIPEI_101, 10);
    expect(nearTaipei).toMatchObject({
      nearest: { name: '山腳斷層', category: 'first' },
      isWithinFaultZone: false,
      faultZoneHalfWidthMeters: 150,
      radiusKm: 10,
    });
    expect(nearTaipei.nearbyFaults.map((fault) => fault.name)).toEqual(['山腳斷層']);

    const onFault = await geoHazardsApi.getActiveFaults(ON_SHANJIAO_FAULT, 10);
    expect(onFault).toMatchObject({ isWithinFaultZone: true, nearest: { name: '山腳斷層', distanceMeters: 0 } });

    const remote = await geoHazardsApi.getActiveFaults({ lat: 21.95, lng: 120.8 }, 10);
    expect(remote.nearbyFaults).toEqual([]);
    expect(remote.nearest).toBeDefined();
  });

  it('rejects coordinates outside Taiwan and an invalid radius with 40000', async () => {
    await expect(geoHazardsApi.getLiquefaction({ lat: 35.68, lng: 139.76 })).rejects.toMatchObject({ code: API_CODES.validation });
    await expect(geoHazardsApi.getActiveFaults({ lat: 25, lng: 130 }, 10)).rejects.toMatchObject({ code: API_CODES.validation });
    await expect(geoHazardsApi.getActiveFaults(TAIPEI_101, 101)).rejects.toMatchObject({ code: API_CODES.validation });
  });

  it('returns 20400 while a dataset has not finished its first sync', async () => {
    markUnavailable('liquefaction');
    markUnavailable('active_fault');

    await expect(geoHazardsApi.getLiquefaction(TAIPEI_101)).rejects.toMatchObject({ code: API_CODES.notFound });
    await expect(geoHazardsApi.getActiveFaults(TAIPEI_101, 10)).rejects.toMatchObject({ code: API_CODES.notFound });
    await expect(geoHazardsApi.getActiveFaultTraces()).rejects.toMatchObject({ code: API_CODES.notFound });
  });

  it('validates the coordinates before checking dataset availability', async () => {
    markUnavailable('liquefaction');

    await expect(geoHazardsApi.getLiquefaction({ lat: 35.68, lng: 139.76 })).rejects.toMatchObject({ code: API_CODES.validation });
  });

  it('lists both datasets and points the liquefaction layer at the mock tile host, never the real one', async () => {
    const { list } = await geoHazardsApi.getDatasets();

    expect(list.map((dataset) => dataset.code)).toEqual(['liquefaction', 'active_fault']);
    expect(list[0].tileUrlTemplate).toBe(MOCK_LIQUEFACTION_TILE_URL_TEMPLATE);
    expect(new URL(MOCK_LIQUEFACTION_TILE_URL_TEMPLATE).hostname).toMatch(/\.test$/);
    expect(list[1].tileUrlTemplate).toBeUndefined();
  });

  it('serves liquefaction tiles that agree with the lookup: coloured inside a zone, transparent elsewhere', async () => {
    const zoom = 15;
    const fetchTile = async (point: { lat: number; lng: number }) => {
      const { x, y } = toTileCoordinates(point, zoom);
      const response = await fetch(MOCK_LIQUEFACTION_TILE_URL_TEMPLATE.replace('{z}', String(zoom)).replace('{x}', String(x)).replace('{y}', String(y)));
      return { contentType: response.headers.get('content-type'), base64: Buffer.from(await response.arrayBuffer()).toString('base64') };
    };

    expect(await fetchTile(TAIPEI_101)).toEqual({ contentType: 'image/png', base64: LIQUEFACTION_TILE_PNG_BASE64.high });
    expect(await fetchTile(MOUNTAINS)).toEqual({ contentType: 'image/png', base64: LIQUEFACTION_TILE_PNG_BASE64.none });
  });

  it('reports a fault once even though its traces are split by line style, as the real API does', async () => {
    const { list } = await geoHazardsApi.getActiveFaultTraces();
    const { nearbyFaults } = await geoHazardsApi.getActiveFaults(ON_SHANJIAO_FAULT, 100);

    expect(list.filter((fault) => fault.name === '山腳斷層').map((fault) => fault.certainty)).toEqual(['inferred', 'observed']);
    expect(nearbyFaults.filter((fault) => fault.name === '山腳斷層')).toHaveLength(1);
  });

  it('returns fault traces as [lng, lat] lines', async () => {
    const { list, dataset } = await geoHazardsApi.getActiveFaultTraces();

    expect(dataset.code).toBe('active_fault');
    expect(list.length).toBeGreaterThan(0);
    const [lng, lat] = list[0].lines[0][0];
    expect(lng).toBeGreaterThan(116);
    expect(lat).toBeLessThan(27);
  });

  it('intercepts Nominatim: landmarks are found, addresses with a house number are not', async () => {
    const search = async (query: string) => {
      const response = await fetch(`${NOMINATIM_SEARCH_URL}?${new URLSearchParams({ q: query, format: 'jsonv2' }).toString()}`);
      return (await response.json()) as unknown[];
    };

    expect(await search('台北101')).toHaveLength(1);
    expect(await search('車站')).toHaveLength(3);
    expect(await search('臺北市信義區市府路1號')).toEqual([]);
    expect(await search('臺北市信義區市府路')).toHaveLength(1);
  });
});
