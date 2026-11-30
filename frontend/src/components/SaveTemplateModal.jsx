import { useState } from 'react';

export default function SaveTemplateModal({ open, onClose, onSubmit, error, saving }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');

    if (!open) return null;

    const canSubmit = name.trim().length > 0 && !saving;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        onSubmit(name.trim(), description.trim());
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000,
            }}
        >
            <form
                onSubmit={handleSubmit}
                style={{
                    background: '#1a1a1a',
                    color: '#fff',
                    padding: 24,
                    borderRadius: 8,
                    width: 360,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                }}
            >
                <h3 style={{ margin: 0 }}>Save template</h3>

                <input
                    type="text"
                    placeholder="Template name (required)"
                    value={name}
                    maxLength={255}
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                />

                <textarea style={{ resize: 'none'}}
                    placeholder="Description (optional)"
                    value={description}
                    maxLength={2000}
                    rows={4}
                    onChange={(e) => setDescription(e.target.value)}
                />

                {error && <div style={{ color: '#ff6b6b' }}>{error}</div>}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" onClick={onClose} disabled={saving}>
                        Cancel
                    </button>
                    <button type="submit" disabled={!canSubmit}>
                        {saving ? 'Saving...' : 'Create template'}
                    </button>
                </div>
            </form>
        </div>
    );
}