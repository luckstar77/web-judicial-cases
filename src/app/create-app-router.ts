import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { tidyAddressBar } from '@/features/geo-hazards/point-link';
import { ROUTER_FUTURE_FLAGS } from './router-future';
import { appRoutes } from './routes';

/**
 * 建立全站的 router。建立之前先整理網址列，router 才不會讀到連結上的座標（見 README「查詢的座標不進網址」）。
 */
export const createAppRouter = (routes: RouteObject[] = appRoutes) => {
  tidyAddressBar();
  return createBrowserRouter(routes, { future: ROUTER_FUTURE_FLAGS });
};
