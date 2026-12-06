import { useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ImageUp, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import AvatarCropModal from '../components/AvatarCropModal';
import { IMAGE_ACCEPT, removeAvatar, uploadAvatar, validateImageFile } from '../services/imageService';
import './ProfilePage.css';

export default function ProfilePage() {
    const { user, loading, updateUser } = useAuth();
    const inputRef = useRef(null);
    const [file, setFile] = useState(null);
    const [error, setError] = useState(null);
    const [cropError, setCropError] = useState(null);
    const [busy, setBusy] = useState(false);

    if (loading) return <div className="profile__state">Loading…</div>;
    if (!user) return <Navigate to="/login" replace />;

    const handlePick = (e) => {
        const picked = e.target.files?.[0];
        e.target.value = '';
        if (!picked) return;
        const problem = validateImageFile(picked);
        setError(problem);
        if (!problem) {
            setCropError(null);
            setFile(picked);
        }
    };

    const handleSave = async (crop) => {
        setBusy(true);
        setCropError(null);
        try {
            const result = await uploadAvatar(file, crop);
            updateUser({ avatarPath: result.avatarPath });
            setFile(null);
        } catch (err) {
            setCropError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const handleRemove = async () => {
        if (!window.confirm('Remove your profile photo?')) return;
        setBusy(true);
        setError(null);
        try {
            await removeAvatar();
            updateUser({ avatarPath: null });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="profile">
            <h1 className="profile__title">Profile</h1>

            <section className="profile__card">
                <div className="profile__photo">
                    <Avatar user={user} size={96} />
                    <div className="profile__photo-actions">
                        <input
                            ref={inputRef}
                            type="file"
                            accept={IMAGE_ACCEPT}
                            onChange={handlePick}
                            hidden
                        />
                        <button
                            type="button"
                            className="profile__button profile__button--primary"
                            onClick={() => inputRef.current?.click()}
                            disabled={busy}
                        >
                            <ImageUp size={14} strokeWidth={1.75} />
                            {user.avatarPath ? 'Change photo' : 'Upload photo'}
                        </button>
                        {user.avatarPath && (
                            <button type="button" className="profile__button" onClick={handleRemove} disabled={busy}>
                                <Trash2 size={14} strokeWidth={1.75} />
                                Remove
                            </button>
                        )}
                        <span className="profile__hint">PNG or JPG, up to 12 MB.</span>
                    </div>
                </div>

                {error && <p className="profile__error" role="alert">{error}</p>}

                <dl className="profile__fields">
                    <dt>Name</dt>
                    <dd>{user.firstName} {user.lastName}</dd>
                    <dt>Email</dt>
                    <dd className="mono">{user.email}</dd>
                    <dt>Role</dt>
                    <dd>{user.role}</dd>
                </dl>
            </section>

            {file && (
                <AvatarCropModal
                    file={file}
                    saving={busy}
                    error={cropError}
                    onCancel={() => setFile(null)}
                    onSave={handleSave}
                />
            )}
        </div>
    );
}
