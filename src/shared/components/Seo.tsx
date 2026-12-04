import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SITE_NAME } from '@/shared/constants/site';
import { reportPageTitle } from '@/shared/utils/analytics';

interface SeoProps {
  title?: string;
  /**
   * 告訴 Google Analytics 的標題，不給就用 `title`。
   * `title` 含使用者輸入的字（搜尋的姓名、電話、身分證）或網友自己寫的內容時一定要另外給：那些不能送給 GA。
   */
  analyticsTitle?: string;
  description?: string;
}

const withSiteName = (title?: string): string => (title ? `${title}｜${SITE_NAME}` : DEFAULT_TITLE);

/** 每頁的 `<title>` 與 description，並把這一頁的標題告訴 Google Analytics。每個頁面都要放一個，否則它的瀏覽會記在上一頁的標題下。 */
export function Seo({ title, analyticsTitle = title, description = DEFAULT_DESCRIPTION }: SeoProps) {
  const fullTitle = withSiteName(title);
  const reportedTitle = withSiteName(analyticsTitle);

  // 頁面的 effect 先於外層版面的 effect 執行，所以版面送這一頁的 `page_view` 時，標題已經是這一頁的
  useEffect(() => {
    reportPageTitle(reportedTitle);
  }, [reportedTitle]);

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
    </Helmet>
  );
}
