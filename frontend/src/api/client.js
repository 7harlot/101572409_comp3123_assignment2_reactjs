import axios from 'axios';
import { tokenStorage } from '../auth/tokenStorage';

// Base URL of the backend, e.g. http://localhost:3000. Set in frontend/.env (see .env.example).
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

// One shared Axios instance: every API call in the app goes through here,
// so auth headers and error handling are written exactly once.
export const apiClient = axios.create({
    baseURL: `${API_BASE_URL}/api/v1`,
    timeout: 15000, // fail after 15 s instead of spinning forever
});

// REQUEST interceptor: attach "Authorization: Bearer <token>" to every request when logged in.
apiClient.interceptors.request.use((requestConfig) => {
    const token = tokenStorage.read();
    if (token) requestConfig.headers.Authorization = `Bearer ${token}`;
    return requestConfig;
});

// The AuthProvider registers a function here, so the API layer can say "session is over"
// without importing React code (keeps the layers separate and avoids circular imports).
let handleSessionExpired = () => {};
export function onSessionExpired(callback) {
    handleSessionExpired = callback;
}

// RESPONSE interceptor: a 401 on a protected call means the token is missing, expired or invalid.
// We log the user out and send them to /login. Login/signup 401s are just "wrong password",
// so those are left for the form to show.
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const isAuthRequest = error.config?.url?.startsWith('/user/');
        if (error.response?.status === 401 && !isAuthRequest) {
            tokenStorage.clear();
            handleSessionExpired(error.response.data?.message || 'Your session has expired. Please log in again.');
        }
        return Promise.reject(error);
    }
);

// Builds the full URL for an <img src>. The API returns "/uploads/abc.png" (a path, not a URL).
export function buildAssetUrl(pathFromApi) {
    return pathFromApi ? `${API_BASE_URL}${pathFromApi}` : null;
}
