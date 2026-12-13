import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { adminDeleteTemplate, adminHideTemplate, adminUnhideTemplate, getAdminTemplates } from '../services/templateService';
import { imageUrl } from '../services/imageService';
import '../styles/AdminPage.css';
import usePageMeta from '../hooks/usePageMeta';

const formatDate = (value) =>
    new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export default function AdminPage() {
    usePageMeta({ title: 'Admin' });
    const { user, loading } = useAuth();
    const isAdmin = user?.role === 'admin';
    const [templates, setTemplates] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [actionError, setActionError] = useState(null);
    const [confirmId, setConfirmId] = useState(null);
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        if (!isAdmin) return;
        let cancelled = false;
        getAdminTemplates()
            .then((list) => { if (!cancelled) setTemplates(list); })
            .catch((err) => { if (!cancelled) setLoadError(err.message); });
        return () => { cancelled = true; };
    }, [isAdmin]);

    if (loading) return <div className="admin__state">Loading…</div>;
    if (!user) return <Navigate to="/login" replace />;
    if (!isAdmin) return <Navigate to="/" replace />;

    const run = async (id, action, onDone) => {
        setBusyId(id);
        setActionError(null);
        try {
            await action(id);
            onDone();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
            setConfirmId(null);
        }
    };

    const handleHide = (id) =>
        run(id, adminHideTemplate, () =>
            setTemplates((list) => list.map((t) => (t.id === id ? { ...t, isPublic: false, hiddenByAdmin: true } : t))));

    const handleUnhide = (id) =>
        run(id, adminUnhideTemplate, () =>
            setTemplates((list) => list.map((t) => (t.id === id ? { ...t, isPublic: true, hiddenByAdmin: false } : t))));

    const handleDelete = (id) =>
        run(id, adminDeleteTemplate, () =>
            setTemplates((list) => list.filter((t) => t.id !== id)));

    const publicCount = templates?.filter((t) => t.isPublic).length ?? 0;
    const soldCount = templates?.filter((t) => t.isSold).length ?? 0;

    return (
        <div className="admin">
            <header className="admin__header">
                <h1>Templates</h1>
                {templates && (
                    <p className="admin__summary">
                        {templates.length} in total, {publicCount} public, {soldCount} sold
                    </p>
                )}
            </header>

            <p className="admin__rule">
                Templates that were never bought can be deleted. Sold templates can only be hidden, so their buyers keep access. A template you hid can be made public again with Unhide.
            </p>

            {actionError && <p className="admin__error" role="alert">{actionError}</p>}

            {loadError ? (
                <p className="admin__error" role="alert">{loadError}</p>
            ) : !templates ? (
                <div className="admin__state">Loading templates…</div>
            ) : templates.length === 0 ? (
                <div className="admin__state">No templates yet.</div>
            ) : (
                <div className="admin__scroll">
                    <table className="admin__table">
                        <caption className="visually-hidden">All templates on PCBForge</caption>
                        <thead>
                            <tr>
                                <th scope="col">Template</th>
                                <th scope="col">Owner</th>
                                <th scope="col" className="admin__num">Versions</th>
                                <th scope="col">Visibility</th>
                                <th scope="col">Sales</th>
                                <th scope="col">Updated</th>
                                <th scope="col"><span className="visually-hidden">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {templates.map((t) => {
                                const busy = busyId === t.id;
                                return (
                                    <tr key={t.id}>
                                        <th scope="row">
                                            <div className="admin__template">
                                                {t.previewImagePath ? (
                                                    <img src={imageUrl(t.previewImagePath)} alt="" className="admin__thumb" />
                                                ) : (
                                                    <span className="admin__thumb admin__thumb--empty" aria-hidden="true" />
                                                )}
                                                <span>
                                                    <span className="admin__name">{t.name}</span>
                                                    <span className="admin__id">#{t.id}</span>
                                                </span>
                                            </div>
                                        </th>
                                        <td data-label="Owner">
                                            <span className="admin__owner">{t.ownerName}</span>
                                            <span className="admin__email">{t.ownerEmail}</span>
                                        </td>
                                        <td className="admin__num" data-label="Versions">{t.versionCount}</td>
                                        <td data-label="Visibility">
                                            {t.hiddenByAdmin ? (
                                                <span className="admin__tag admin__tag--hidden">Hidden by admin</span>
                                            ) : (
                                                <span className={`admin__tag${t.isPublic ? ' admin__tag--on' : ''}`}>
                                                    {t.isPublic ? 'Public' : 'Private'}
                                                </span>
                                            )}
                                        </td>
                                        <td data-label="Sales">
                                            <span className={`admin__tag${t.isSold ? ' admin__tag--on' : ''}`}>
                                                {t.isSold ? 'Sold' : 'Not sold'}
                                            </span>
                                        </td>
                                        <td className="admin__date" data-label="Updated">{formatDate(t.updatedAt)}</td>
                                        <td className="admin__actions">
                                            {confirmId === t.id ? (
                                                <span className="admin__confirm">
                                                    <span>Delete for good?</span>
                                                    <button type="button" className="admin__danger" onClick={() => handleDelete(t.id)} disabled={busy}>
                                                        {busy ? 'Deleting…' : 'Delete'}
                                                    </button>
                                                    <button type="button" onClick={() => setConfirmId(null)} disabled={busy}>Keep</button>
                                                </span>
                                            ) : (
                                                <>
                                                    {t.hiddenByAdmin ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleUnhide(t.id)}
                                                            disabled={busy}
                                                            title="Make it public again"
                                                        >
                                                            <Eye size={13} strokeWidth={1.75} aria-hidden="true" />
                                                            {busy ? 'Unhiding…' : 'Unhide'}
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleHide(t.id)}
                                                            disabled={!t.isPublic || busy}
                                                            title={t.isPublic ? 'Make it private' : 'Kept private by its owner'}
                                                        >
                                                            <EyeOff size={13} strokeWidth={1.75} aria-hidden="true" />
                                                            Hide
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="admin__danger"
                                                        onClick={() => setConfirmId(t.id)}
                                                        disabled={t.isSold || busy}
                                                        title={t.isSold ? 'Sold templates can’t be deleted' : 'Delete this template'}
                                                    >
                                                        <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                                                        Delete
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
