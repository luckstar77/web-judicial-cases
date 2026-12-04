import { useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { createAppRouter } from './create-app-router';
import { AppProviders } from './providers';
import { createQueryClient } from './query-client';
import { ROUTER_PROVIDER_FUTURE_FLAGS } from './router-future';

const router = createAppRouter();

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} future={ROUTER_PROVIDER_FUTURE_FLAGS} />
    </AppProviders>
  );
}
