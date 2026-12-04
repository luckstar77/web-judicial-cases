import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle } from '@/shared/utils/analytics';
import { renderWithProviders } from '@/test/render';
import { CaseListPage } from './CaseListPage';

vi.mock('@/shared/utils/analytics', () => ({ reportPageTitle: vi.fn() }));

const reportedTitles = () => vi.mocked(reportPageTitle).mock.calls.map(([title]) => title);

describe('CaseListPage', () => {
  beforeEach(() => {
    vi.mocked(reportPageTitle).mockReset();
  });

  it('shows the searched name, phone or ID number on the tab, and keeps it out of what Google Analytics is told', async () => {
    renderWithProviders(<CaseListPage />, { route: '/cases?keyword=A123456789' });

    await waitFor(() => expect(document.title).toBe(`「A123456789」的網友回報｜${SITE_NAME}`));
    expect(reportedTitles()).toEqual([`網友回報搜尋結果｜${SITE_NAME}`]);
  });

  it('is reported as the list of reports itself when nothing is being searched', async () => {
    renderWithProviders(<CaseListPage />, { route: '/cases' });

    await waitFor(() => expect(document.title).toBe(`網友回報｜${SITE_NAME}`));
    expect(reportedTitles()).toEqual([`網友回報｜${SITE_NAME}`]);
  });
});
