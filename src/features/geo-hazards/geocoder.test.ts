import { describe, expect, it, vi } from 'vitest';
import { TOKEN_STORAGE_KEY } from '@/shared/constants/storage-keys';
import { createGeocoder, GEOCODER_MIN_INTERVAL_MS, GeocoderError, NOMINATIM_SEARCH_URL, stripHouseNumber } from './geocoder';

interface NominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
}

const TAIPEI_101: NominatimItem = { place_id: 1, lat: '25.0339640', lon: '121.5644680', display_name: '台北101, 信義路五段, 信義區, 臺北市, 臺灣' };
const CITY_HALL_ROAD: NominatimItem = { place_id: 2, lat: '25.0375', lon: '121.5637', display_name: '市府路, 信義區, 臺北市, 臺灣' };
const TOKYO: NominatimItem = { place_id: 3, lat: '35.68', lon: '139.76', display_name: '東京都, 日本' };

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** 假時鐘：sleep 會推進時間，方便驗證兩次請求的間隔。 */
const createClock = () => {
  let current = 1_000_000;
  const sleeps: number[] = [];
  return {
    now: () => current,
    sleep: vi.fn(async (ms: number) => {
      sleeps.push(ms);
      current += ms;
    }),
    advance: (ms: number) => {
      current += ms;
    },
    sleeps,
  };
};

const setup = (responder: (query: string) => Response | Promise<Response>) => {
  const clock = createClock();
  const queries: string[] = [];
  const fetchFn = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const url = new URL(String(input));
    const query = url.searchParams.get('q') ?? '';
    queries.push(query);
    return responder(query);
  });
  const geocoder = createGeocoder({ fetchFn, now: clock.now, sleep: clock.sleep });
  return { geocoder, fetchFn, clock, queries };
};

describe('stripHouseNumber', () => {
  it.each([
    ['臺北市信義區市府路1號', '臺北市信義區市府路'],
    ['台北市大安區復興南路一段390號2樓', '台北市大安區復興南路一段'],
    ['新北市板橋區文化路一段188巷44號', '新北市板橋區文化路一段188巷'],
    ['高雄市前鎮區中山二路5之1號', '高雄市前鎮區中山二路'],
    ['臺中市西屯區台灣大道三段99號之3', '臺中市西屯區台灣大道三段'],
    ['台北市中正區忠孝西路一段49之2', '台北市中正區忠孝西路一段'],
    ['台北市松山區南京東路四段2號12F', '台北市松山區南京東路四段'],
    ['台北市松山區南京東路四段12樓', '台北市松山區南京東路四段'],
    ['臺北市信義區市府路１號', '臺北市信義區市府路'],
    ['臺北市信義區市府路 1 號', '臺北市信義區市府路'],
  ])('%s → %s', (input, expected) => {
    expect(stripHouseNumber(input)).toBe(expected);
  });

  it.each(['台北101', '板橋車站', '高雄市前鎮區中山二路', '新北市板橋區文化路一段188巷', '1號'])('returns null when there is nothing to strip: %s', (input) => {
    expect(stripHouseNumber(input)).toBeNull();
  });
});

describe('createGeocoder', () => {
  it('sends a Nominatim search with the usage-policy parameters and maps the results', async () => {
    const { geocoder, fetchFn } = setup(() => jsonResponse([TAIPEI_101]));

    const outcome = await geocoder.search('  台北101 ');

    expect(outcome).toEqual({
      match: 'exact',
      query: '台北101',
      results: [{ id: '1', label: TAIPEI_101.display_name, point: { lat: 25.033964, lng: 121.564468 } }],
    });
    const url = new URL(String(fetchFn.mock.calls[0][0]));
    expect(`${url.origin}${url.pathname}`).toBe(NOMINATIM_SEARCH_URL);
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: '台北101', format: 'jsonv2', countrycodes: 'tw', limit: '5', 'accept-language': 'zh-TW' });
  });

  it('never sends custom headers such as the login token', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'secret-login-token');
    const { geocoder, fetchFn } = setup(() => jsonResponse([TAIPEI_101]));

    await geocoder.search('台北101');

    const init = fetchFn.mock.calls[0][1];
    expect(init?.headers).toBeUndefined();
    expect(init?.credentials).toBe('omit');
    expect(JSON.stringify(init)).not.toContain('secret-login-token');
  });

  it('retries without the house number after at least 1.1 seconds and reports a street-level match', async () => {
    const { geocoder, queries, clock } = setup((query) => jsonResponse(query === '臺北市信義區市府路' ? [CITY_HALL_ROAD] : []));

    const outcome = await geocoder.search('臺北市信義區市府路1號');

    expect(queries).toEqual(['臺北市信義區市府路1號', '臺北市信義區市府路']);
    expect(clock.sleeps).toEqual([GEOCODER_MIN_INTERVAL_MS]);
    expect(GEOCODER_MIN_INTERVAL_MS).toBeGreaterThanOrEqual(1100);
    expect(outcome.match).toBe('street');
    expect(outcome.query).toBe('臺北市信義區市府路');
    expect(outcome.results).toHaveLength(1);
  });

  it('does not retry when the query has no house number', async () => {
    const { geocoder, queries } = setup(() => jsonResponse([]));

    const outcome = await geocoder.search('不存在的地標');

    expect(queries).toEqual(['不存在的地標']);
    expect(outcome).toEqual({ match: 'none', query: '不存在的地標', results: [] });
  });

  it('reports no match when the stripped query also finds nothing', async () => {
    const { geocoder, queries } = setup(() => jsonResponse([]));

    const outcome = await geocoder.search('臺北市信義區不存在路1號');

    expect(queries).toHaveLength(2);
    expect(outcome.match).toBe('none');
    expect(outcome.results).toEqual([]);
  });

  it('drops results outside Taiwan or with malformed coordinates', async () => {
    const { geocoder } = setup(() => jsonResponse([TOKYO, { place_id: 9, lat: 'abc', lon: '121', display_name: '壞資料' }, TAIPEI_101]));

    const outcome = await geocoder.search('台北101');

    expect(outcome.results.map((item) => item.id)).toEqual(['1']);
  });

  it('keeps at least the minimum interval between separate searches', async () => {
    const { geocoder, clock } = setup(() => jsonResponse([TAIPEI_101]));

    await geocoder.search('台北101');
    clock.advance(300);
    await geocoder.search('台北101');

    expect(clock.sleeps).toEqual([GEOCODER_MIN_INTERVAL_MS - 300]);
  });

  it('does not wait when the previous search was long enough ago', async () => {
    const { geocoder, clock } = setup(() => jsonResponse([TAIPEI_101]));

    await geocoder.search('台北101');
    clock.advance(GEOCODER_MIN_INTERVAL_MS + 1);
    await geocoder.search('台北101');

    expect(clock.sleeps).toEqual([]);
  });

  it('times out with a timeout error', async () => {
    const fetchFn = vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    const geocoder = createGeocoder({ fetchFn, timeoutMs: 20 });

    await expect(geocoder.search('台北101')).rejects.toMatchObject({ name: 'GeocoderError', kind: 'timeout' });
  });

  it('reports a timeout while the response body is still downloading as a timeout', async () => {
    const fetchFn = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      const stalledBody = new Promise<unknown>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
      return { ok: true, status: 200, json: () => stalledBody } as Response;
    });
    const geocoder = createGeocoder({ fetchFn, timeoutMs: 20 });

    await expect(geocoder.search('台北101')).rejects.toMatchObject({ name: 'GeocoderError', kind: 'timeout' });
  });

  it('turns HTTP errors into a GeocoderError', async () => {
    const { geocoder } = setup(() => jsonResponse({ error: 'blocked' }, 429));

    const error = await geocoder.search('台北101').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(GeocoderError);
    expect(error).toMatchObject({ kind: 'http' });
  });

  it('turns network failures into a GeocoderError', async () => {
    const { geocoder } = setup(() => Promise.reject(new TypeError('Failed to fetch')));

    await expect(geocoder.search('台北101')).rejects.toMatchObject({ kind: 'network' });
  });

  it('rejects an unexpected response body', async () => {
    const { geocoder } = setup(() => jsonResponse({ not: 'an array' }));

    await expect(geocoder.search('台北101')).rejects.toMatchObject({ kind: 'invalid-response' });
  });

  it('reports a caller-initiated abort as aborted rather than a timeout', async () => {
    const fetchFn = vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    const geocoder = createGeocoder({ fetchFn });
    const controller = new AbortController();

    const pending = geocoder.search('台北101', controller.signal);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ kind: 'aborted' });
  });
});
