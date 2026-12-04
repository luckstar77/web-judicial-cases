import { Box } from '@mui/material';
import type { MouseEvent } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { RouteProgress } from '@/shared/components/RouteProgress';
import { usePageViewTracking } from '@/shared/hooks/use-page-view-tracking';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { BOTTOM_NAV_OFFSET } from './nav-items';
import { TopBar } from './TopBar';

const MAIN_CONTENT_ID = 'main-content';

/**
 * 直接把焦點移到主要內容，不走瀏覽器預設的 `#main-content` 跳轉：
 * 那會多一筆沒有 state 的瀏覽紀錄，頁面記在 state 裡的東西（例如地質風險頁選定的位置）就不見了。
 */
const skipToMainContent = (event: MouseEvent<HTMLAnchorElement>): void => {
  event.preventDefault();
  document.getElementById(MAIN_CONTENT_ID)?.focus();
};

export function AppShell() {
  usePageViewTracking();

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', pb: { xs: BOTTOM_NAV_OFFSET, md: 0 } }}>
      <Box
        component="a"
        href={`#${MAIN_CONTENT_ID}`}
        onClick={skipToMainContent}
        sx={{
          position: 'absolute',
          left: 8,
          top: -48,
          zIndex: (theme) => theme.zIndex.tooltip,
          px: 2,
          py: 1,
          borderRadius: '8px',
          bgcolor: 'primary.main',
          color: '#fff',
          '&:focus': { top: 8 },
        }}
      >
        跳到主要內容
      </Box>
      <RouteProgress />
      <TopBar />
      <Box component="main" id={MAIN_CONTENT_ID} tabIndex={-1} sx={{ flex: 1, outline: 'none' }}>
        <Outlet />
      </Box>
      <Footer />
      <BottomNav />
      <ScrollRestoration />
    </Box>
  );
}
