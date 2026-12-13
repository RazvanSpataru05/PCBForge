

export async function getAllComponents() {
    const res = await fetch('/api/components');
    if (!res.ok) throw new Error('Failed to load components');

    return res.json();
}