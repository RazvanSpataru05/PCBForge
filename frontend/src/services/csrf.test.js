import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetCsrfToken, secureFetch } from './csrf';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const empty = (status) => new Response(status === 204 ? null : '', { status });
const rejected = () => json({ code: 'csrf_token_invalid', message: 'Your security token is missing or expired.' }, 400);

let tokens;
let handler;

beforeEach(() => {
    resetCsrfToken();
    tokens = ['token-1', 'token-2', 'token-3'];
    handler = () => empty(204);
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
        if (url === '/api/auth/csrf') return json({ token: tokens.shift() });
        return handler(url, options);
    }));
});

afterEach(() => vi.unstubAllGlobals());

const calls = () => fetch.mock.calls.map(([url, options]) => ({ url, token: options?.headers?.['X-XSRF-TOKEN'] }));

describe('secureFetch', () => {
    it('does not ask for a token on GET requests', async () => {
        await secureFetch('/api/templates');

        expect(calls()).toEqual([{ url: '/api/templates', token: undefined }]);
    });

    it('adds the token header to POST, PUT and DELETE requests', async () => {
        await secureFetch('/api/templates/create', { method: 'POST' });
        await secureFetch('/api/templates/1', { method: 'delete' });

        expect(calls()).toEqual([
            { url: '/api/auth/csrf', token: undefined },
            { url: '/api/templates/create', token: 'token-1' },
            { url: '/api/templates/1', token: 'token-1' },
        ]);
    });

    it('always sends the session cookie and keeps the caller headers', async () => {
        await secureFetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' } });

        const options = fetch.mock.calls[1][1];
        expect(options.credentials).toBe('include');
        expect(options.headers['Content-Type']).toBe('application/json');
    });

    it('asks for the token only once when several requests start together', async () => {
        await Promise.all([
            secureFetch('/a', { method: 'POST' }),
            secureFetch('/b', { method: 'PUT' }),
        ]);

        expect(calls().filter((c) => c.url === '/api/auth/csrf')).toHaveLength(1);
    });

    it('gets a new token after a reset, for example after login', async () => {
        await secureFetch('/a', { method: 'POST' });
        resetCsrfToken();
        await secureFetch('/b', { method: 'POST' });

        expect(calls().at(-1)).toEqual({ url: '/b', token: 'token-2' });
    });

    it('retries once with a fresh token when the server rejects the token', async () => {
        let attempts = 0;
        handler = () => (++attempts === 1 ? rejected() : empty(204));

        const response = await secureFetch('/a', { method: 'POST', body: '{}' });

        expect(response.status).toBe(204);
        expect(calls().filter((c) => c.url === '/a').map((c) => c.token)).toEqual(['token-1', 'token-2']);
    });

    it('does not retry a normal validation error that has a message', async () => {
        handler = () => json({ errors: { Name: ['Name is required.'] } }, 400);

        const response = await secureFetch('/a', { method: 'POST' });

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ errors: { Name: ['Name is required.'] } });
        expect(calls().filter((c) => c.url === '/a')).toHaveLength(1);
    });

    it('retries only once even if the server keeps rejecting', async () => {
        handler = () => rejected();

        const response = await secureFetch('/a', { method: 'POST' });

        expect(response.status).toBe(400);
        expect(calls().filter((c) => c.url === '/a')).toHaveLength(2);
    });

    it('does not retry a 400 without a body', async () => {
        handler = () => empty(400);

        await secureFetch('/a', { method: 'POST' });

        expect(calls().filter((c) => c.url === '/a')).toHaveLength(1);
    });

    it('forgets the token when the session has expired', async () => {
        handler = () => empty(401);
        await secureFetch('/a', { method: 'POST' });
        handler = () => empty(204);

        await secureFetch('/b', { method: 'POST' });

        expect(calls().at(-1)).toEqual({ url: '/b', token: 'token-2' });
    });

    it('still sends the request when the token cannot be fetched, so the server gives the real error', async () => {
        fetch.mockImplementationOnce(async () => empty(500));

        const response = await secureFetch('/a', { method: 'POST' });

        expect(response.status).toBe(204);
        expect(calls()[1]).toEqual({ url: '/a', token: undefined });
    });
});

describe('rate limiting', () => {
    it('does not retry a request that was refused for being too frequent', async () => {
        handler = () => json({ code: 'rate_limited', message: 'Too many requests. Try again in 30 seconds.', retryAfterSeconds: 30 }, 429);

        const response = await secureFetch('/api/auth/login', { method: 'POST' });

        expect(response.status).toBe(429);
        expect((await response.json()).message).toBe('Too many requests. Try again in 30 seconds.');
        expect(calls().filter((c) => c.url === '/api/auth/login')).toHaveLength(1);
    });
});
