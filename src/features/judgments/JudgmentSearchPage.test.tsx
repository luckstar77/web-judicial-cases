import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle } from '@/shared/utils/analytics';
import { renderWithProviders } from '@/test/render';
import { JudgmentSearchPage } from './JudgmentSearchPage';

vi.mock('@/shared/utils/analytics', () => ({ reportPageTitle: vi.fn() }));

const reportedTitles = () => vi.mocked(reportPageTitle).mock.calls.map(([title]) => title);

describe('JudgmentSearchPage', () => {
  beforeEach(() => {
    vi.mocked(reportPageTitle).mockReset();
  });

  it('shows the searched name on the tab, and keeps that name out of what Google Analytics is told', async () => {
    renderWithProviders(<JudgmentSearchPage />, { route: '/judgments?keyword=王小明' });

    await waitFor(() => expect(document.title).toBe(`「王小明」的判決查詢結果｜${SITE_NAME}`));
    expect(reportedTitles()).toEqual([`判決查詢結果｜${SITE_NAME}`]);
  });

  it('is reported as the search page itself before anything has been searched', async () => {
    renderWithProviders(<JudgmentSearchPage />, { route: '/judgments' });

    await waitFor(() => expect(document.title).toBe(`判決查詢｜${SITE_NAME}`));
    expect(reportedTitles()).toEqual([`判決查詢｜${SITE_NAME}`]);
  });
});
