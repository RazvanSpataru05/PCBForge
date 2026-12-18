import { secureFetch } from './csrf';
import { SESSION_EXPIRED, errorFromResponse } from './http';

async function send(url, { method = 'GET', body } = {}) {
    const response = await secureFetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
    });

    if (response.ok) {
        if (response.status === 204) return null;
        return response.json();
    }

    if (response.status === 401) {
        throw new Error(SESSION_EXPIRED);
    }

    throw await errorFromResponse(response, 'Something went wrong. Please try again.');
}

export const createTemplate = (dto) =>
    send('/api/templates/create', { method: 'POST', body: dto });

export const getLatestTemplates = (count = 12) =>
    send(`/api/templates/latest?count=${count}`);

export const setTemplateVisibility = (id, isPublic, price) =>
    send(`/api/templates/${id}/visibility`, { method: 'PUT', body: { isPublic, price } });
export const getMyTemplates = () =>
    send('/api/templates');

export const updateTemplateDetails = (id, dto) =>
    send(`/api/templates/${id}/details`, { method: 'PUT', body: dto });

export const getVersions = (templateId) =>
    send(`/api/templates/${templateId}/versions`);

export const getVersion = (templateId, versionId) =>
    send(`/api/templates/${templateId}/versions/${versionId}`);

export const createVersion = (templateId, dto) =>
    send(`/api/templates/${templateId}/versions`, { method: 'POST', body: dto });

export const updateVersion = (templateId, versionId, dto) =>
    send(`/api/templates/${templateId}/versions/${versionId}`, { method: 'PUT', body: dto });

export const deleteVersion = (templateId, versionId) =>
    send(`/api/templates/${templateId}/versions/${versionId}`, { method: 'DELETE' });

export const deleteTemplate = (id) =>
    send(`/api/templates/${id}`, { method: 'DELETE' });

export const getAdminTemplates = () =>
    send('/api/admin/templates');

export const adminDeleteTemplate = (id) =>
    send(`/api/admin/templates/${id}`, { method: 'DELETE' });

export const adminHideTemplate = (id) =>
    send(`/api/admin/templates/${id}/hide`, { method: 'PUT' });

export const adminUnhideTemplate = (id) =>
    send(`/api/admin/templates/${id}/unhide`, { method: 'PUT' });

export const getMarketplaceTemplate = (id) =>
    send(`/api/marketplace/templates/${id}`);

// when user presses "purchase"
export const startCheckout = (id) =>
    send(`/api/marketplace/templates/${id}/checkout`, { method: 'POST' });

export const getCheckoutStatus = (sessionId) =>
    send(`/api/marketplace/checkout/${encodeURIComponent(sessionId)}`);

export const getPurchases = () =>
    send('/api/marketplace/purchases');
