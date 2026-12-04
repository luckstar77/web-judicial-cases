import { screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/mocks/server';
import { ok } from '@/mocks/utils';
import type { CaseDetail } from '@/shared/api/types';
import { API_PATHS } from '@/shared/constants/api';
import { API_BASE_URL } from '@/shared/constants/env';
import { buildCaseDetailPath, ROUTES } from '@/shared/constants/routes';
import { SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle } from '@/shared/utils/analytics';
import { buildCase, CASE_FIXTURE } from '@/test/factories';
import { renderWithProviders } from '@/test/render';
import { CaseDetailPage } from './CaseDetailPage';

vi.mock('@/shared/utils/analytics', () => ({ reportPageTitle: vi.fn() }));

const reportedTitles = () => vi.mocked(reportPageTitle).mock.calls.map(([title]) => title);

/** 固定回報內容並清空留言，讓畫面只呈現回報本身。 */
const renderDetail = (item: CaseDetail) => {
  server.use(
    http.get(`${API_BASE_URL}${API_PATHS.caseDetail}`, () => ok(item)),
    http.get(`${API_BASE_URL}${API_PATHS.caseComments}`, () => ok({ list: [] })),
  );
  return renderWithProviders(<CaseDetailPage />, { route: buildCaseDetailPath(item.id), path: ROUTES.caseDetail });
};

describe('CaseDetailPage', () => {
  beforeEach(() => {
    vi.mocked(reportPageTitle).mockReset();
  });

  it('shows the report and when it was posted', async () => {
    renderDetail(buildCase());

    expect(await screen.findByRole('heading', { level: 1, name: CASE_FIXTURE.title })).toBeInTheDocument();
    expect(screen.getByText('網友回報・未經查證')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '事件經過' })).toBeInTheDocument();
    expect(screen.getByText('月租 18,000 元')).toBeInTheDocument();
    expect(screen.getByText(`${CASE_FIXTURE.minutesAgo} 分鐘前`)).toBeInTheDocument();
  });

  it('shows only the posted time under the title, without naming whoever posted the report', async () => {
    renderDetail(buildCase());

    const postedTime = await screen.findByText(`${CASE_FIXTURE.minutesAgo} 分鐘前`);
    expect(postedTime.parentElement).toHaveTextContent(new RegExp(`^發布於 ${CASE_FIXTURE.minutesAgo} 分鐘前$`));
  });

  it('is already reported to Google Analytics under its own title while the report is still loading, not under the title of the page before', () => {
    renderWithProviders(<CaseDetailPage />, { route: '/cases/1', path: ROUTES.caseDetail });

    expect(reportedTitles()).toEqual([`回報詳情｜${SITE_NAME}`]);
  });

  it('shows the title its author wrote on the tab, and keeps that title out of what Google Analytics is told', async () => {
    renderDetail(buildCase());

    // 先等回報本身顯示出來：分頁標題可能還留著前一筆測試的值，不能拿它判斷載入完了沒
    await screen.findByRole('heading', { level: 1, name: CASE_FIXTURE.title });
    await waitFor(() => expect(document.title).toBe(`${CASE_FIXTURE.title}｜${SITE_NAME}`));
    expect([...new Set(reportedTitles())]).toEqual([`回報詳情｜${SITE_NAME}`]);
  });
});
