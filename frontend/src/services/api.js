import { resetCsrfToken, secureFetch } from './csrf';

async function request(url, options = {}) {
    const response = await secureFetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
    });

    if (response.status === 204) return null;

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(data?.message || 'Request failed');
        error.status = response.status;
        error.errors = data?.errors || null;
        throw error;
    }

    return data;
}

export const register = (dto) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(dto) });

export async function login(dto) {
    const user = await request('/api/auth/login', { method: 'POST', body: JSON.stringify(dto) });
    resetCsrfToken();
    return user;
}

export async function logout() {
    try {
        return await request('/api/auth/logout', { method: 'POST' });
    } finally {
        resetCsrfToken();
    }
}

export const getMe = () =>
    request('/api/auth/me');