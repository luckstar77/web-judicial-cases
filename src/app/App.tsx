import { useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { createAppRouter } from './create-app-router';
import { AppProviders } from './providers';
import { createQueryClient } from './query-client';
import { ROUTER_PROVIDER_FUTURE_FLAGS } from './router-future';

// 在模組載入時就建立：要比 main.tsx 的 initAnalytics 先整理好網址列，否則網址不是標準寫法的那次載入 GA 不會啟動
const router = createAppRouter();

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} future={ROUTER_PROVIDER_FUTURE_FLAGS} />
    </AppProviders>
  );
}
