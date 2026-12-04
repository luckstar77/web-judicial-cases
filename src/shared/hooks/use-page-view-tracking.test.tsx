import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

const reportedPages = () => vi.mocked(trackPageView).mock.calls.map(([page]) => page);

describe('usePageViewTracking', () => {
  beforeEach(() => {
    vi.mocked(trackPageView).mockReset();
  });

  it('reports each page it shows, again whenever the path or the query string changes', () => {
    const { result } = renderTracking('/geo-hazards');

    act(() => result.current('/judgments?keyword=rent&page=2'));
    act(() => result.current('/judgments?keyword=rent&page=3'));

    expect(reportedPages()).toEqual(['/geo-hazards', '/judgments?keyword=rent&page=2', '/judgments?keyword=rent&page=3']);
  });

  it('leaves out what follows the #, and does not count a change there as a new page view', () => {
    const { result } = renderTracking('/geo-hazards');

    act(() => result.current('/faq#fees'));
    act(() => result.current('/faq#posting'));

    expect(reportedPages()).toEqual(['/geo-hazards', '/faq']);
  });

  it('does not count picking a point, which only changes the history state, as a new page view', () => {
    const { result } = renderTracking('/geo-hazards');

    act(() => result.current('/geo-hazards', { state: { geoPoint: { lat: '25.0143', lng: '121.4635' } } }));
    act(() => result.current('/geo-hazards', { state: { geoPoint: { lat: '25.0144', lng: '121.4636' } }, replace: true }));

    expect(reportedPages()).toEqual(['/geo-hazards']);
  });
});
