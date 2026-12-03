
export async function createTemplate(dto) {
    const response = await fetch('/api/templates/create', {
        method: 'POST',
        body: JSON.stringify(dto),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json'},
    });

    if (response.status === 201) return await response.json();

    if (response.status === 401) {
        throw new Error('Session expired. Please log in again.');
    }

    const text = await response.text();
    let message = text || 'Something went wrong. Please try again.';

    try {
        const obj = JSON.parse(text);
        if (obj.errors) message = Object.values(obj.errors)[0][0];
    } catch {

    }

    throw new Error(message);
}

export async function updateTemplate(id, dto) {
    const response = await fetch(`/api/templates/${id}`, {
        method: 'PUT',
        body: JSON.stringify(dto),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
    });

    if (response.status === 204) return;
    if (response.status === 401) throw new Error('Session expired. Please log in again.');

    const text = await response.text();
    let message = text || 'Something went wrong. Please try again.';

    try {
        const obj = JSON.parse(text);
        if (obj.errors) messaage = Object.values(obj.errors)[0][0];

    } catch {

    }
    throw new Error(message);
}

export async function getTemplate(id) {
    const response = await fetch(`/api/templates/${id}`,
        {   method: 'GET',
            credentials: 'include'
        });

    if (response.status === 200) return await response.json();
    if (response.status === 401) throw new Error('Session expired. Please log in again.');
    if (response.status === 403) throw new Error('You do not have access to this template.');
    if (response.status === 404) throw new Error('Template not found.');

    throw new Error('Something went wrong. Please try again.');
}

export async function getMyTemplates() {
    const response = await fetch('/api/templates', { credentials: 'include' });

    if (response.status === 200) return await response.json();
    if (response.status === 401) throw new Error('Session expired. Please log in again.');

    throw new Error('Something went wrong. Please try again.');
}

export async function updateTemplateDetails(id, dto) {
    const response = await fetch(`/api/templates/${id}/details`, {
        method: 'PUT',
        body: JSON.stringify(dto),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
    });

    if (response.status === 204) return;
    if (response.status === 401) throw new Error('Session expired. Please log in again.');

    const text = await response.text();
    let message = text || 'Something went wrong. Please try again.';

    try {
        const obj = JSON.parse(text);
        if (obj.errors) message = Object.values(obj.errors)[0][0];
    } catch {

    }

    throw new Error(message);
}