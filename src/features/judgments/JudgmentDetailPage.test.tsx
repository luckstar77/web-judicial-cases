import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/shared/constants/routes';
import { SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle } from '@/shared/utils/analytics';
import { renderWithProviders } from '@/test/render';
import { JudgmentDetailPage } from './JudgmentDetailPage';

vi.mock('@/shared/utils/analytics', () => ({ reportPageTitle: vi.fn() }));

describe('JudgmentDetailPage', () => {
  beforeEach(() => {
    vi.mocked(reportPageTitle).mockReset();
  });

  it('is already reported to Google Analytics under its own title while the judgment is still loading, not under the title of the page before', () => {
    renderWithProviders(<JudgmentDetailPage />, { route: '/judgments/1', path: ROUTES.judgmentDetail });

    expect(vi.mocked(reportPageTitle).mock.calls).toEqual([[`判決詳情｜${SITE_NAME}`]]);
  });
});
