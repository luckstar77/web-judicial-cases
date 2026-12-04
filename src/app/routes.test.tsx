import { waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROUTES } from '@/shared/constants/routes';
import { ROUTER_FUTURE_FLAGS } from './router-future';
import { appRoutes } from './routes';

describe('appRoutes', () => {
  it('takes an old /upload link to the report form before any page is shown, in place of the /upload entry in the history', async () => {
    const router = createMemoryRouter(appRoutes, { initialEntries: [ROUTES.legacyUpload], future: ROUTER_FUTURE_FLAGS });

    await waitFor(() => expect(router.state.initialized).toBe(true));

    expect(router.state.location.pathname).toBe(ROUTES.caseCreate);
    // 取代而不是新增：否則按上一頁回到 /upload，又會被轉回來
    expect(router.state.historyAction).toBe('REPLACE');
    router.dispose();
  });
});
