import { useState } from 'react';
import '../../shared/Modal.css';

export default function SaveVersionModal({
    currentVersionName,
    nextVersionNumber,
    canOverwrite,
    saving,
    error,
    onSaveAsNew,
    onOverwrite,
    onClose,
}) {
    const [name, setName] = useState('');

    const handleSaveAsNew = (e) => {
        e.preventDefault();
        onSaveAsNew(name.trim());
    };

    return (
        <div className="modal-backdrop">
            <form className="modal" onSubmit={handleSaveAsNew}>
                <h3>Save changes</h3>

                <div className="modal__section">
                    <p>Create a new version of this template.</p>
                    <input
                        type="text"
                        placeholder={`VERSION_${nextVersionNumber}`}
                        value={name}
                        maxLength={100}
                        onChange={(e) => setName(e.target.value)}
                        autoFocus
                    />
                    <span className="modal__hint">Leave empty to use the default name.</span>
                    <div className="modal__actions">
                        <button type="submit" className="modal__primary" disabled={saving}>
                            {saving ? 'Saving...' : 'Save as new version'}
                        </button>
                    </div>
                </div>

                <div className="modal__section">
                    <p>Or replace the version you are editing: <strong>{currentVersionName}</strong></p>
                    {!canOverwrite && (
                        <span className="modal__hint">
                            This template has been sold, so existing versions are read-only.
                        </span>
                    )}
                    <div className="modal__actions">
                        <button type="button" onClick={onOverwrite} disabled={saving || !canOverwrite}>
                            Overwrite {currentVersionName}
                        </button>
                    </div>
                </div>

                {error && <div className="modal__error">{error}</div>}

                <div className="modal__actions">
                    <button type="button" onClick={onClose} disabled={saving}>
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
}
