import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from '@/shared/utils/analytics';

/** 換頁（路徑或查詢字串改變）時送一筆 `page_view`；只換 history state（例如在地質風險頁選點）或只換 `#` 之後的部分不算換頁。 */
export const usePageViewTracking = (): void => {
  const { pathname, search } = useLocation();

  useEffect(() => {
    trackPageView(`${pathname}${search}`);
  }, [pathname, search]);
};
