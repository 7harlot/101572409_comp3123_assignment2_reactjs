import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../src/auth/AuthContext';
import { apiClient } from '../src/api/client';
import App from '../src/App';

const makeToken = (payload) => `header.${btoa(JSON.stringify(payload))}.signature`;

function renderApp(startPath) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <MemoryRouter initialEntries={[startPath]}>
            <QueryClientProvider client={queryClient}>
                <AuthProvider><App /></AuthProvider>
            </QueryClientProvider>
        </MemoryRouter>
    );
}

// Swap Axios's network layer for a fake, so no real backend is needed
function fakeApi(handler) {
    apiClient.defaults.adapter = async (config) => handler(config);
}

afterEach(() => localStorage.clear());

it('redirects to login when not authenticated', () => {
    renderApp('/employees');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
});

it('sends the Bearer token and shows the employee list', async () => {
    localStorage.setItem('comp3123_a2_token', makeToken({ username: 'ash', exp: Date.now() / 1000 + 3600 }));
    let sentAuthorization;
    fakeApi((config) => {
        sentAuthorization = config.headers.Authorization;
        return { status: 200, data: { employees: [{ id: '1', first_name: 'Misty', last_name: 'Waters', email: 'm@x.com', position: 'Designer', department: 'Design', salary: 1000 }] }, headers: {}, config };
    });
    renderApp('/employees');
    expect(await screen.findByText(/Misty Waters/)).toBeInTheDocument();
    expect(sentAuthorization).toMatch(/^Bearer header\./);
    expect(screen.getByText(/Signed in as/)).toHaveTextContent('ash');
});

it('logs out and explains why when the API answers 401', async () => {
    localStorage.setItem('comp3123_a2_token', makeToken({ username: 'ash', exp: Date.now() / 1000 + 3600 }));
    fakeApi((config) => Promise.reject(Object.assign(new Error('401'), {
        config, response: { status: 401, data: { message: 'Token has expired, please log in again' }, headers: {} },
    })));
    renderApp('/employees');
    expect(await screen.findByText('Token has expired, please log in again')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(localStorage.getItem('comp3123_a2_token')).toBeNull();
});

it('shows the search terms from the URL and calls the search endpoint', async () => {
    localStorage.setItem('comp3123_a2_token', makeToken({ username: 'ash', exp: Date.now() / 1000 + 3600 }));
    const requestedUrls = [];
    fakeApi((config) => {
        requestedUrls.push({ url: config.url, params: config.params });
        return { status: 200, data: { employees: [] }, headers: {}, config };
    });
    renderApp('/employees?department=Design');
    expect(await screen.findByText('No employees match this search.')).toBeInTheDocument();
    expect(requestedUrls[0]).toEqual({ url: '/emp/employees/search', params: { department: 'Design' } });

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(await screen.findByText(/No employees yet/)).toBeInTheDocument();
    expect(requestedUrls.at(-1).url).toBe('/emp/employees');
});
