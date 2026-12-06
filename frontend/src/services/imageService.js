export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg'];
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
    const response = await fetch(url, { method, credentials: 'include', body: form });

    if (response.ok) {
        return response.status === 204 ? null : response.json();
    }
    if (response.status === 401) throw new Error('Session expired. Please log in again.');
    if (response.status === 413) throw new Error('The image must be at most 12 MB.');

    const text = await response.text();
    let message = text || 'Upload failed. Please try again.';
    try {
        const obj = JSON.parse(text);
        if (obj?.errors) message = Object.values(obj.errors)[0][0];
        else if (obj?.message) message = obj.message;
        else if (obj?.title) message = obj.title;
    } catch {
        // plain-text error message from the server, already in `message`
    }
    throw new Error(message);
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

export function removeAvatar() {
    return sendForm('/api/users/me/avatar', undefined, 'DELETE');
}
