import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { movePointOutOfAddressBar } from '@/features/geo-hazards/point-link';
import { ROUTER_FUTURE_FLAGS } from './router-future';
import { appRoutes } from './routes';

/**
 * 建立全站的 router（見 README「查詢的座標不進網址」）。
 * 先把連結上的座標搬進瀏覽紀錄的 state，router 才不會讀到，之後的網址列也不會再出現。
 */
export const createAppRouter = (routes: RouteObject[] = appRoutes) => {
  movePointOutOfAddressBar();
  return createBrowserRouter(routes, { future: ROUTER_FUTURE_FLAGS });
};
