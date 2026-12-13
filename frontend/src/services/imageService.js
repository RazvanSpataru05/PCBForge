import { secureFetch } from './csrf';
import { SESSION_EXPIRED, errorFromResponse } from './http';

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg'];
export const IMAGE_ACCEPT = '.png,.jpg,.jpeg,image/png,image/jpeg';

export const imageUrl = (path) => (path ? `/api/images/${path}` : null);

export function validateImageFile(file) {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!['.png', '.jpg', '.jpeg'].includes(extension) || !ALLOWED_IMAGE_TYPES.includes(file.type)) {
        return 'Only .png and .jpg images are allowed.';
    }
    if (file.size > MAX_IMAGE_BYTES) {
        return 'The image must be at most 12 MB.';
    }
    return null;
}

async function sendForm(url, form, method = 'PUT') {
    const response = await secureFetch(url, { method, body: form });

    if (response.ok) {
        return response.status === 204 ? null : response.json();
    }
    if (response.status === 401) throw new Error(SESSION_EXPIRED);
    if (response.status === 413) throw new Error('The image must be at most 12 MB.');

    throw await errorFromResponse(response, 'Upload failed. Please try again.');
}

export function uploadTemplatePreview(templateId, blob) {
    const form = new FormData();
    form.append('file', blob, 'preview.png');
    return sendForm(`/api/templates/${templateId}/preview`, form);
}

export function uploadAvatar(file, crop) {
    const form = new FormData();
    form.append('file', file);
    form.append('x', String(crop.x));
    form.append('y', String(crop.y));
    form.append('size', String(crop.size));
    return sendForm('/api/users/me/avatar', form);
}
