import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, X } from 'lucide-react';
import { parsePrice } from '../services/marketplace';
import { deleteTemplate, deleteVersion, getVersions } from '../services/templateService';
import '../styles/Modal.css';
import '../styles/EditTemplateModal.css';

export default function EditTemplateModal({ template, onClose, onSave, onDeleted, onVersionsChanged, error, saving }) {
    const [name, setName] = useState(template.name);
    const [description, setDescription] = useState(template.description ?? '');
    const [isPublic, setIsPublic] = useState(!!template.isPublic);
    const [priceText, setPriceText] = useState(template.price == null ? '' : Number(template.price).toFixed(2));

    const [versions, setVersions] = useState(null);
    const [locked, setLocked] = useState(false);
    const [versionsError, setVersionsError] = useState(null);
    const [confirmVersionId, setConfirmVersionId] = useState(null);
    const [busyVersionId, setBusyVersionId] = useState(null);

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [confirmName, setConfirmName] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        getVersions(template.id)
            .then((list) => {
                if (cancelled) return;
                setVersions([...list.versions].sort((a, b) => b.versionNumber - a.versionNumber));
                setLocked(!list.canEdit);
            })
            .catch((err) => {
                if (!cancelled) setVersionsError(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, [template.id]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape' && !saving && !deleting) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, saving, deleting]);

    const busy = saving || deleting || busyVersionId !== null;
    const { price, error: priceFormatError } = parsePrice(priceText);
    const priceError = priceFormatError ?? (isPublic && price === null ? 'Set a price to make the template public.' : null);
    const canSubmit = name.trim().length > 0 && !priceError && !busy;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        onSave({ name: name.trim(), description: description.trim(), isPublic, price });
    };

    const handleDeleteVersion = async (version) => {
        setBusyVersionId(version.id);
        setVersionsError(null);
        try {
            await deleteVersion(template.id, version.id);
            const next = versions.filter((v) => v.id !== version.id);
            setVersions(next);
            onVersionsChanged(next.length);
        } catch (err) {
            setVersionsError(err.message);
        } finally {
            setBusyVersionId(null);
            setConfirmVersionId(null);
        }
    };

    const handleDeleteTemplate = async () => {
        setDeleting(true);
        setDeleteError(null);
        try {
            await deleteTemplate(template.id);
            onDeleted(template.id);
        } catch (err) {
            setDeleteError(err.message);
            setDeleting(false);
        }
    };

    const latestId = versions?.[0]?.id;

    let versionList;
    if (versionsError && !versions) {
        versionList = <p className="modal__hint" role="alert">Couldn’t load the versions: {versionsError}</p>;
    } else if (!versions) {
        versionList = <p className="modal__hint">Loading versions…</p>;
    } else {
        versionList = (
            <ul className="edit-versions">
                {versions.map((v) => {
                    const isLatest = v.id === latestId;
                    const confirming = confirmVersionId === v.id;
                    let reason = null;
                    if (locked) reason = 'Sold templates keep every version.';
                    else if (versions.length === 1) reason = 'A template keeps at least one version.';
                    else if (isLatest) reason = 'Delete the latest version in the editor, so the preview is redrawn.';

                    return (
                        <li key={v.id} className="edit-versions__row">
                            <span className="edit-versions__number mono">v{v.versionNumber}</span>
                            <span className="edit-versions__name">{v.name}</span>
                            <time className="edit-versions__date mono" dateTime={v.createdAt}>{v.createdAt.slice(0, 10)}</time>
                            {confirming ? (
                                <span className="edit-versions__confirm">
                                    <button type="button" onClick={() => handleDeleteVersion(v)} disabled={busy}>
                                        {busyVersionId === v.id ? 'Deleting…' : 'Delete'}
                                    </button>
                                    <button type="button" onClick={() => setConfirmVersionId(null)} disabled={busyVersionId === v.id}>
                                        Keep
                                    </button>
                                </span>
                            ) : (
                                <button
                                    type="button"
                                    className="edit-versions__delete"
                                    onClick={() => setConfirmVersionId(v.id)}
                                    disabled={busy || reason !== null}
                                    title={reason ?? `Delete ${v.name}`}
                                    aria-label={`Delete ${v.name}`}
                                >
                                    <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
        );
    }

    return (
        <div className="modal-backdrop">
            <form className="modal edit-template" onSubmit={handleSubmit} aria-labelledby="edit-template-title">
                <div className="edit-template__head">
                    <h3 id="edit-template-title">Edit template</h3>
                    <button type="button" className="edit-template__close" onClick={onClose} disabled={saving || deleting} aria-label="Close">
                        <X size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                </div>

                <label className="edit-template__field">
                    <span>Name</span>
                    <input
                        type="text"
                        value={name}
                        maxLength={255}
                        onChange={(e) => setName(e.target.value)}
                        autoFocus
                    />
                </label>

                <label className="edit-template__field">
                    <span>Description</span>
                    <textarea
                        placeholder="Optional"
                        value={description}
                        maxLength={2000}
                        rows={4}
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </label>

                <div className="edit-template__field">
                    <span id="edit-visibility-label">Visibility</span>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={isPublic}
                        aria-labelledby="edit-visibility-label"
                        className={`visibility-switch${isPublic ? ' visibility-switch--on' : ''}`}
                        onClick={() => setIsPublic((v) => !v)}
                    >
                        <span className="visibility-switch__track" aria-hidden="true" />
                        {isPublic ? 'Public' : 'Private'}
                    </button>
                </div>

                <label className="edit-template__field">
                    <span>Price</span>
                    <span className="edit-template__price">
                        <input
                            type="text"
                            inputMode="decimal"
                            className="mono"
                            placeholder="0.00"
                            value={priceText}
                            onChange={(e) => setPriceText(e.target.value)}
                            aria-invalid={priceError ? 'true' : undefined}
                            aria-describedby="edit-price-hint"
                        />
                        <span className="edit-template__currency" aria-hidden="true">€</span>
                    </span>
                    <span id="edit-price-hint" className={priceError ? 'modal__error' : 'modal__hint'}>
                        {priceError ?? '0 makes it free. Paid templates cost 0.50 – 20.00 €.'}
                    </span>
                </label>

                <div className="edit-template__field">
                    <span>Versions</span>
                    {versionList}
                    {versions && versionsError && <p className="modal__error" role="alert">{versionsError}</p>}
                    {versions && !locked && versions.length > 1 && (
                        <p className="modal__hint">
                            The latest version is deleted from the <Link to={`/editor/${template.id}`}>editor</Link>, which redraws the preview.
                        </p>
                    )}
                </div>

                {error && <div className="modal__error" role="alert">{error}</div>}

                <div className="modal__actions">
                    <button type="submit" className="modal__primary" disabled={!canSubmit}>
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                </div>

                <div className="edit-template__danger">
                    {locked ? (
                        <p className="modal__hint">This template has been sold, so it can’t be deleted.</p>
                    ) : !deleteOpen ? (
                        <button type="button" onClick={() => setDeleteOpen(true)} disabled={busy}>
                            Delete template
                        </button>
                    ) : (
                        <>
                            <p>
                                This deletes <strong>{template.name}</strong>, all its versions and its preview.
                                Type the name to confirm.
                            </p>
                            <input
                                type="text"
                                placeholder={template.name}
                                value={confirmName}
                                onChange={(e) => setConfirmName(e.target.value)}
                                aria-label="Template name"
                                autoFocus
                            />
                            {deleteError && <p className="modal__error" role="alert">{deleteError}</p>}
                            <div className="modal__actions">
                                <button
                                    type="button"
                                    className="edit-template__delete"
                                    onClick={handleDeleteTemplate}
                                    disabled={confirmName !== template.name || deleting}
                                >
                                    {deleting ? 'Deleting…' : 'Delete template'}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </form>
        </div>
    );
}
