import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trackPageView } from '@/shared/utils/analytics';
import { renderWithProviders } from '@/test/render';
import { AppShell } from './AppShell';

vi.mock('@/shared/utils/analytics', () => ({ trackPageView: vi.fn() }));

describe('AppShell', () => {
  beforeEach(() => {
    vi.mocked(trackPageView).mockClear();
    // jsdom 沒有實作 scrollTo（ScrollRestoration 會呼叫）
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  it('reports a page view for the page it shows', () => {
    renderWithProviders(<AppShell />, { route: '/faq' });

    expect(trackPageView).toHaveBeenCalledTimes(1);
  });

  it('skips to the main content by moving the focus itself, not by a `#main-content` jump that adds a history entry without the state the page remembered', () => {
    renderWithProviders(<AppShell />, { route: '/geo-hazards' });

    const isBrowserJumpAllowed = fireEvent.click(screen.getByRole('link', { name: '跳到主要內容' }));

    expect(isBrowserJumpAllowed).toBe(false);
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
