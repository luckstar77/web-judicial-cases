import { describe, expect, it } from 'vitest';
import { readPointState } from '@/features/geo-hazards/point-link';
import { createAppRouter } from './create-app-router';

describe('createAppRouter', () => {
  it('tidies the address before the router reads it: coordinates arrive as the state of that history entry, the rest in its standard spelling', () => {
    window.history.replaceState(null, '', '/geo-hazards?lat=25.033964&utm_source=line&key%77ord=x&lng=121.564468');

    const router = createAppRouter([{ path: '*', element: null }]);

    expect(router.state.location.search).toBe('?utm_source=line&keyword=x');
    expect(readPointState(router.state.location.state)).toEqual({ lat: '25.033964', lng: '121.564468' });
    router.dispose();
    window.history.replaceState(null, '', '/');
  });
});
