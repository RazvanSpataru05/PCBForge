import { useState } from 'react';
import './Modal.css';

export default function EditTemplateModal({
    template,
    onClose,
    onSave,
    error,
    saving
}) {
    const [name, setName] = useState(template.name);
    const [description, setDescription] = useState(template.description ?? '');

    const canSubmit = name.trim().length > 0 && !saving;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        onSave(name.trim(), description.trim());
    };

    return (
        <div className="modal-backdrop">
            <form className="modal" onSubmit={handleSubmit}>
                <h3>Edit template</h3>

                <input
                    type="text"
                    placeholder="Template name (required)"
                    value={name}
                    maxLength={255}
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                />

                <textarea
                    placeholder="Description (optional)"
                    value={description}
                    maxLength={2000}
                    rows={4}
                    onChange={(e) => setDescription(e.target.value)}
                />

                {error && <div className="modal__error">{error}</div>}

                <div className="modal__actions">
                    <button type="button" onClick={onClose} disabled={saving}>
                        Cancel
                    </button>
                    <button type="submit" className="modal__primary" disabled={!canSubmit}>
                        {saving ? 'Saving...' : 'Save'}
                    </button>
                </div>
            </form>
        </div>
    );
}
