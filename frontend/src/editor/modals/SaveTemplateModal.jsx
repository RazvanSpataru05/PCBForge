import { useState } from 'react';
import '../../shared/Modal.css';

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
        <div className="modal-backdrop">
            <form className="modal" onSubmit={handleSubmit}>
                <h3>Save template</h3>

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

                <span className="modal__hint">This first save becomes VERSION_1.</span>

                {error && <div className="modal__error">{error}</div>}

                <div className="modal__actions">
                    <button type="button" onClick={onClose} disabled={saving}>
                        Cancel
                    </button>
                    <button type="submit" className="modal__primary" disabled={!canSubmit}>
                        {saving ? 'Saving...' : 'Create template'}
                    </button>
                </div>
            </form>
        </div>
    );
}
