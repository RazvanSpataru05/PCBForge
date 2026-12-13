import { describe, expect, it } from 'vitest';
import { errorFromResponse } from './http';

const response = (status, body) => new Response(body, { status });

describe('errorFromResponse', () => {
    it('uses the first validation error from ASP.NET', async () => {
        const body = JSON.stringify({ title: 'One or more validation errors occurred.', errors: { Name: ['Name is required.'] } });
        const error = await errorFromResponse(response(400, body), 'fallback');
        expect(error.message).toBe('Name is required.');
        expect(error.status).toBe(400);
    });

    it('uses the message field of a JSON error', async () => {
        const error = await errorFromResponse(response(409, JSON.stringify({ message: 'Name already used.' })), 'fallback');
        expect(error.message).toBe('Name already used.');
    });

    it('uses the title when there is no message', async () => {
        const error = await errorFromResponse(response(404, JSON.stringify({ title: 'Not Found' })), 'fallback');
        expect(error.message).toBe('Not Found');
    });

    it('uses a plain-text body as it is', async () => {
        const error = await errorFromResponse(response(403, 'You do not own this template.'), 'fallback');
        expect(error.message).toBe('You do not own this template.');
        expect(error.status).toBe(403);
    });

    it('falls back when the body is empty or a JSON object without a message', async () => {
        expect((await errorFromResponse(response(500, ''), 'Try again.')).message).toBe('Try again.');
        expect((await errorFromResponse(response(500, '{}'), 'Try again.')).message).toBe('Try again.');
    });
});
