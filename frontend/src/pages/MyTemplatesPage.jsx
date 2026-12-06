import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyTemplates, setTemplateVisibility, updateTemplateDetails } from '../services/templateService';
import TemplateCard from '../components/TemplateCard';
import EditTemplateModal from '../components/EditTemplateModal';
import './MyTemplatesPage.css';

export default function MyTemplatesPage() {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // edit template modal states
    const [editingTemplate, setEditingTemplate] = useState(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);

    // edit handler
    const handleEdit = (template) => {
        setSaveError(null);
        setEditingTemplate(template);
    }

    // save template details
    const handleSaveDetails = async (name, description) => {
        setSaving(true);
        setSaveError(null);
        try {
            await updateTemplateDetails(editingTemplate.id, { name, description });

            setTemplates((prev) =>
                prev.map((t) => (t.id === editingTemplate.id ? { ...t, name, description } : t))
            );
            setEditingTemplate(null);

        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const [visibilityBusyId, setVisibilityBusyId] = useState(null);
    const [visibilityError, setVisibilityError] = useState(null);

    const handleToggleVisibility = async (template) => {
        const next = !template.isPublic;
        setVisibilityBusyId(template.id);
        setVisibilityError(null);
        try {
            await setTemplateVisibility(template.id, next);
            setTemplates((prev) => prev.map((t) => (t.id === template.id ? { ...t, isPublic: next } : t)));
        } catch (err) {
            setVisibilityError(`Couldn’t change “${template.name}”: ${err.message}`);
        } finally {
            setVisibilityBusyId(null);
        }
    };

    useEffect(() => {
        getMyTemplates()
            .then(setTemplates)
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="my-templates__status">Loading templates...</div>;
    if (error) return <div className="my-templates__status my-templates__status--error">{error}</div>;

    return (
        <section className="my-templates">
            <header className="my-templates__header">
                <h1>My templates</h1>
                <Link to="/editor" className="my-templates__create">Create template</Link>
            </header>

            {visibilityError && (
                <p className="my-templates__status my-templates__status--error" role="alert">{visibilityError}</p>
            )}

            {templates.length === 0 ? (

                <p className="my-templates__status">You have no templates.</p>
            ) : (
                <div className="my-templates__grid">
                    {templates.map((t) => (
                        <TemplateCard
                            key={t.id}
                            template={t}
                            onEdit={handleEdit}
                            onToggleVisibility={handleToggleVisibility}
                            visibilityBusy={visibilityBusyId === t.id} />
                    ))}

                    {editingTemplate && (
                        <EditTemplateModal
                            template={editingTemplate}
                            onClose={() => setEditingTemplate(null)}
                            onSave={handleSaveDetails}
                            error={saveError}
                            saving={saving}
                        />
                    )}
                </div>
            )}
        </section>
    );
}