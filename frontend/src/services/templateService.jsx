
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
    console.log(id);
    const response = await fetch(`api/templates/${id}`, {
        method: 'PUT',
        body: JSON.stringify(dto),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
    });

    if (response.status === 204) return;

    if (response.status === 401) {
        throw new Error('Session expired. Please log in again.');
    }

    const text = await response.text();
    let message = text || 'Something went wrong. Please try again.';

    try {
        const obj = JSON.parse(text);
        if (obj.errors) messaage = Object.values(obj.errors)[0][0];

    } catch {

    }
    throw new Error(message);
}