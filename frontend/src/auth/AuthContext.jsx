import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import * as authApi from '../api/authApi';
import { onSessionExpired } from '../api/client';
import { decodeTokenPayload, isTokenExpired, tokenStorage } from './tokenStorage';

const AuthContext = createContext(null);

// Reads a still-valid token from storage on page load (or drops an expired one)
function loadInitialToken() {
    const storedToken = tokenStorage.read();
    if (storedToken && !isTokenExpired(storedToken)) return storedToken;
    tokenStorage.clear();
    return null;
}

// Holds "who is logged in" for the whole app. Any component can call useAuth().
export function AuthProvider({ children }) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [token, setToken] = useState(loadInitialToken);
    const [sessionMessage, setSessionMessage] = useState(''); // shown on the login page after a forced logout

    const logout = useCallback(
        (reasonMessage = '') => {
            tokenStorage.clear();
            setToken(null);
            setSessionMessage(reasonMessage);
            queryClient.clear(); // forget cached employees so the next user never sees them
            navigate('/login', { replace: true });
        },
        [navigate, queryClient]
    );

    // The Axios interceptor calls this on any 401 from a protected endpoint
    useEffect(() => {
        onSessionExpired((message) => logout(message));
    }, [logout]);

    // Log out on the client exactly when the token expires, even if the user makes no request
    useEffect(() => {
        if (!token) return undefined;
        const expiresAtMs = decodeTokenPayload(token).exp * 1000;
        const timerId = setTimeout(() => logout('Your session has expired. Please log in again.'), expiresAtMs - Date.now());
        return () => clearTimeout(timerId);
    }, [token, logout]);

    const login = useCallback(async (credentials) => {
        const { token: newToken } = await authApi.login(credentials);
        tokenStorage.save(newToken);
        setSessionMessage('');
        setToken(newToken);
    }, []);

    const authState = useMemo(
        () => ({
            isAuthenticated: Boolean(token),
            username: token ? decodeTokenPayload(token)?.username : null,
            sessionMessage,
            login,
            logout,
        }),
        [token, sessionMessage, login, logout]
    );

    return <AuthContext.Provider value={authState}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const authState = useContext(AuthContext);
    if (!authState) throw new Error('useAuth must be used inside <AuthProvider>');
    return authState;
}
