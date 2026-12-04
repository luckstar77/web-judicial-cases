import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers';
import { createQueryClient } from '@/app/query-client';
import { ROUTER_FUTURE_FLAGS, ROUTER_PROVIDER_FUTURE_FLAGS } from '@/app/router-future';
import { Seo } from '@/shared/components/Seo';
import { SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle, trackPageView } from '@/shared/utils/analytics';
import { renderWithProviders } from '@/test/render';
import { AppShell } from './AppShell';

vi.mock('@/shared/utils/analytics', () => ({ trackPageView: vi.fn(), reportPageTitle: vi.fn() }));

describe('AppShell', () => {
  beforeEach(() => {
    vi.mocked(trackPageView).mockReset();
    vi.mocked(reportPageTitle).mockReset();
    // jsdom 沒有實作 scrollTo（ScrollRestoration 會呼叫）
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  it('reports each page after that page has told Google Analytics its title, so the view is never counted under the title of the page before', async () => {
    const steps: string[] = [];
    vi.mocked(reportPageTitle).mockImplementation((title) => {
      steps.push(`title ${title}`);
    });
    vi.mocked(trackPageView).mockImplementation((page) => {
      steps.push(`view ${page}`);
    });
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { path: '/faq', element: <Seo title="常見問題" /> },
            { path: '/geo-hazards', element: <Seo title="地質風險查詢" /> },
          ],
        },
      ],
      { initialEntries: ['/faq'], future: ROUTER_FUTURE_FLAGS },
    );
    render(
      <AppProviders queryClient={createQueryClient()}>
        <RouterProvider router={router} future={ROUTER_PROVIDER_FUTURE_FLAGS} />
      </AppProviders>,
    );

    await act(() => router.navigate('/geo-hazards'));

    expect(steps).toEqual([`title 常見問題｜${SITE_NAME}`, 'view /faq', `title 地質風險查詢｜${SITE_NAME}`, 'view /geo-hazards']);
  });

  it('skips to the main content by moving the focus itself, not by a `#main-content` jump that adds a history entry without the state the page remembered', () => {
    renderWithProviders(<AppShell />, { route: '/geo-hazards' });

    const isBrowserJumpAllowed = fireEvent.click(screen.getByRole('link', { name: '跳到主要內容' }));

    expect(isBrowserJumpAllowed).toBe(false);
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
