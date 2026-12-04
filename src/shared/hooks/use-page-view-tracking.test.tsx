import { act, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { createMemoryRouter, MemoryRouter, Outlet, RouterProvider, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Seo } from '@/shared/components/Seo';
import { SITE_NAME } from '@/shared/constants/site';
import { trackPageView } from '@/shared/utils/analytics';
import { usePageViewTracking } from './use-page-view-tracking';

vi.mock('@/shared/utils/analytics', () => ({ trackPageView: vi.fn() }));

const renderTracking = (initialEntry: string) =>
  renderHook(
    () => {
      usePageViewTracking();
      return useNavigate();
    },
    { wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter> },
  );

describe('usePageViewTracking', () => {
  beforeEach(() => {
    vi.mocked(trackPageView).mockReset();
  });

  it('reports again whenever the path or the query string changes', () => {
    const { result } = renderTracking('/geo-hazards');

    act(() => result.current('/judgments?keyword=rent&page=2'));
    act(() => result.current('/judgments?keyword=rent&page=3'));

    expect(trackPageView).toHaveBeenCalledTimes(3);
  });

  it('does not count picking a point, which only changes the history state, as a new page view', () => {
    const { result } = renderTracking('/geo-hazards');

    act(() => result.current('/geo-hazards', { state: { geoPoint: { lat: '25.0143', lng: '121.4635' } } }));
    act(() => result.current('/geo-hazards', { state: { geoPoint: { lat: '25.0144', lng: '121.4636' } }, replace: true }));

    expect(trackPageView).toHaveBeenCalledTimes(1);
  });

  it('reports each page under its own title, not the title of the page before', async () => {
    const titles: string[] = [];
    vi.mocked(trackPageView).mockImplementation(() => {
      titles.push(document.title);
    });
    function Layout() {
      usePageViewTracking();
      return <Outlet />;
    }
    const router = createMemoryRouter(
      [
        {
          element: <Layout />,
          children: [
            { path: '/faq', element: <Seo title="常見問題" /> },
            { path: '/geo-hazards', element: <Seo title="地質風險查詢" /> },
          ],
        },
      ],
      { initialEntries: ['/faq'] },
    );
    render(
      <HelmetProvider>
        <RouterProvider router={router} />
      </HelmetProvider>,
    );

    await act(() => router.navigate('/geo-hazards'));

    expect(titles).toEqual([`常見問題｜${SITE_NAME}`, `地質風險查詢｜${SITE_NAME}`]);
  });
});
