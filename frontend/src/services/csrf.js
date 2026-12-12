const HEADER_NAME = 'X-XSRF-TOKEN';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const REJECTION_CODE = 'csrf_token_invalid';

let tokenPromise = null;

export function resetCsrfToken() {
    tokenPromise = null;
}

async function fetchToken() {
    const response = await fetch('/api/auth/csrf', { credentials: 'include' });
    if (!response.ok) throw new Error('Could not get a security token.');
    const data = await response.json();
    return data.token;
}

async function csrfHeaders(method) {
    if (SAFE_METHODS.has(method)) return {};
    tokenPromise ??= fetchToken().catch((error) => {
        tokenPromise = null;
        throw error;
    });
    try {
        return { [HEADER_NAME]: await tokenPromise };
    } catch {
        return {};
    }
}

async function isTokenRejection(response) {
    if (response.status !== 400) return false;
    const body = await response.clone().json().catch(() => null);
    return body?.code === REJECTION_CODE;
}

export async function secureFetch(url, options = {}) {
    const method = (options.method ?? 'GET').toUpperCase();

    const send = async () => fetch(url, {
        credentials: 'include',
        ...options,
        headers: { ...options.headers, ...(await csrfHeaders(method)) },
    });

    let response = await send();
    if (!SAFE_METHODS.has(method) && await isTokenRejection(response)) {
        resetCsrfToken();
        response = await send();
    }
    if (response.status === 401) resetCsrfToken();
    return response;
}
