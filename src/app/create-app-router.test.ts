import { afterEach, describe, expect, it } from 'vitest';
import { readPointState } from '@/features/geo-hazards/point-link';
import { createAppRouter } from './create-app-router';

const ANY_PAGE = [{ path: '*', element: null }];
const visit = (address: string): void => window.history.replaceState(null, '', address);

describe('createAppRouter', () => {
  afterEach(() => {
    visit('/');
  });

  it('never lets the router see the coordinates of a link in the address: they arrive as the state of that history entry', () => {
    visit('/geo-hazards?lat=25.033964&utm_source=line&lng=121.564468');

    const router = createAppRouter(ANY_PAGE);

    expect(router.state.location.search).toBe('?utm_source=line');
    expect(readPointState(router.state.location.state)).toEqual({ lat: '25.033964', lng: '121.564468' });
    router.dispose();
  });
});
