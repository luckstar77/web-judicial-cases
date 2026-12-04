import { render, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TITLE, SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle } from '@/shared/utils/analytics';
import { Seo } from './Seo';

vi.mock('@/shared/utils/analytics', () => ({ reportPageTitle: vi.fn() }));

const renderSeo = (seo: JSX.Element) => render(<HelmetProvider>{seo}</HelmetProvider>);
const reportedTitles = () => vi.mocked(reportPageTitle).mock.calls.map(([title]) => title);

describe('Seo', () => {
  beforeEach(() => {
    vi.mocked(reportPageTitle).mockReset();
  });

  it('puts the page title on the tab and reports the same title to Google Analytics', async () => {
    renderSeo(<Seo title="常見問題" />);

    await waitFor(() => expect(document.title).toBe(`常見問題｜${SITE_NAME}`));
    expect(reportedTitles()).toEqual([`常見問題｜${SITE_NAME}`]);
  });

  it('uses the site title for a page without a title of its own', async () => {
    renderSeo(<Seo />);

    await waitFor(() => expect(document.title).toBe(DEFAULT_TITLE));
    expect(reportedTitles()).toEqual([DEFAULT_TITLE]);
  });

  it('reports the title meant for Google Analytics when the title on the tab holds what a visitor typed', async () => {
    renderSeo(<Seo title="「0912345678」的搜尋結果" analyticsTitle="搜尋結果" />);

    await waitFor(() => expect(document.title).toBe(`「0912345678」的搜尋結果｜${SITE_NAME}`));
    expect(reportedTitles()).toEqual([`搜尋結果｜${SITE_NAME}`]);
  });

  it('reports the new title when the title of the page changes, as it does once a judgment has loaded', () => {
    const { rerender } = renderSeo(<Seo title="判決詳情" />);

    rerender(
      <HelmetProvider>
        <Seo title="返還押租金 112 年度北簡字第 1 號" />
      </HelmetProvider>,
    );

    expect(reportedTitles()).toEqual([`判決詳情｜${SITE_NAME}`, `返還押租金 112 年度北簡字第 1 號｜${SITE_NAME}`]);
  });
});
