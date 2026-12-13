export const SESSION_EXPIRED = 'Session expired. Please log in again.';

function parseJson(text) {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

export async function errorFromResponse(response, fallback) {
    const text = await response.text();
    const body = parseJson(text);
    const message = (body?.errors && Object.values(body.errors)[0]?.[0])
        || body?.message
        || body?.title
        || (body === null && text)
        || fallback;
    const error = new Error(message);
    error.status = response.status;
    return error;
}
