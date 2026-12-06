import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { AuthProvider } from './auth/AuthContext';
import App from './App';
import './styles/app.css';

// TanStack Query client: caches server data and refetches it when it may be stale.
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000, // data is "fresh" for 30 s: no refetch when moving between pages quickly
            // Retry network hiccups once, but never retry 4xx answers (401/403/404/429 won't fix themselves,
            // and retrying a 429 would only burn more of the rate limit)
            retry: (failureCount, error) => failureCount < 1 && !(error.response?.status >= 400 && error.response?.status < 500),
            refetchOnWindowFocus: false,
        },
    },
});

// Provider order: Router first (AuthProvider uses navigate), then Query (AuthProvider clears the cache on logout)
createRoot(document.getElementById('root')).render(
    <StrictMode>
        <BrowserRouter>
            <QueryClientProvider client={queryClient}>
                <AuthProvider>
                    <App />
                </AuthProvider>
                <ReactQueryDevtools initialIsOpen={false} />
            </QueryClientProvider>
        </BrowserRouter>
    </StrictMode>
);
