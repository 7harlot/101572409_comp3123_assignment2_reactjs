import { apiClient } from './client';

// POST /api/v1/user/signup  { username, email, password } -> { user }
export async function signup(credentials) {
    const { data } = await apiClient.post('/user/signup', credentials);
    return data.user;
}

// POST /api/v1/user/login  { username | email, password } -> { token, user }
export async function login(credentials) {
    const { data } = await apiClient.post('/user/login', credentials);
    return { token: data.token, user: data.user };
}
