import { useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ImageUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import AvatarCropModal from '../components/AvatarCropModal';
import MyTemplatesSection from '../components/MyTemplatesSection';
import PurchasedSection from '../components/PurchasedSection';
import useMyTemplates from '../components/useMyTemplates';
import { IMAGE_ACCEPT, uploadAvatar, validateImageFile } from '../services/imageService';
import './ProfilePage.css';
import usePageMeta from '../components/usePageMeta';

export default function ProfilePage() {
    usePageMeta({ title: 'Profile' });
    const { user, loading, updateUser } = useAuth();
    const inputRef = useRef(null);
    const [file, setFile] = useState(null);
    const [error, setError] = useState(null);
    const [cropError, setCropError] = useState(null);
    const [busy, setBusy] = useState(false);
    const { templates, setTemplates, error: templatesError } = useMyTemplates(!!user);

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

    const publicCount = templates ? templates.filter((t) => t.isPublic).length : null;

    return (
        <div className="profile">
            <aside className="profile__card" aria-label="Your account">
                <div className="profile__photo">
                    <Avatar user={user} size={96} />
                    <div>
                        <h1 className="profile__name">{user.firstName} {user.lastName}</h1>
                    </div>
                </div>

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
                </div>

                {error && <p className="profile__error" role="alert">{error}</p>}

                <dl className="profile__stats">
                    <div>
                        <dt>Templates</dt>
                        <dd className="mono">{templates ? templates.length : '–'}</dd>
                    </div>
                    <div>
                        <dt>Public</dt>
                        <dd className="mono">{publicCount ?? '–'}</dd>
                    </div>
                    <div>
                        <dt>Private</dt>
                        <dd className="mono">{templates ? templates.length - publicCount : '–'}</dd>
                    </div>
                </dl>

            </aside>

            <div className="profile__main">
                <MyTemplatesSection templates={templates} setTemplates={setTemplates} error={templatesError} />
                <PurchasedSection />
            </div>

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
