import { Helmet } from 'react-helmet-async';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SITE_NAME } from '@/shared/constants/site';

interface SeoProps {
  title?: string;
  description?: string;
}

/**
 * 每頁的 `<title>` 與 description。
 * `defer={false}`：換頁的同一次畫面更新就把標題換好；預設會等到下一個畫格，
 * 那時頁面瀏覽紀錄已經送出，記到的會是上一頁的標題。
 */
export function Seo({ title, description = DEFAULT_DESCRIPTION }: SeoProps) {
  const fullTitle = title ? `${title}｜${SITE_NAME}` : DEFAULT_TITLE;
  return (
    <Helmet defer={false}>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
    </Helmet>
  );
}
