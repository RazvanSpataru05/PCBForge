import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { setTemplateVisibility, updateTemplateDetails } from '../services/templateService';
import TemplateCard from './TemplateCard';
import EditTemplateModal from './EditTemplateModal';
import './MyTemplatesSection.css';

export default function MyTemplatesSection({ templates, setTemplates, error }) {
    const [editingTemplate, setEditingTemplate] = useState(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const [visibilityBusyId, setVisibilityBusyId] = useState(null);
    const [visibilityError, setVisibilityError] = useState(null);

    const handleEdit = (template) => {
        setSaveError(null);
        setEditingTemplate(template);
    };

    const handleSaveDetails = async (name, description) => {
        setSaving(true);
        setSaveError(null);
        try {
            await updateTemplateDetails(editingTemplate.id, { name, description });
            setTemplates((prev) => prev.map((t) => (t.id === editingTemplate.id ? { ...t, name, description } : t)));
            setEditingTemplate(null);
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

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

    let content;
    if (error) {
        content = <p className="my-templates__status" role="alert">Couldn’t load your templates: {error}</p>;
    } else if (!templates) {
        content = <p className="my-templates__status">Loading templates…</p>;
    } else if (templates.length === 0) {
        content = (
            <div className="my-templates__empty">
                <p>You haven’t made a template yet. Start a board in the editor and save it to see it here.</p>
                <Link to="/editor" className="my-templates__create">
                    <Plus size={14} strokeWidth={2} aria-hidden="true" />
                    Create template
                </Link>
            </div>
        );
    } else {
        content = (
            <div className="my-templates__grid">
                {templates.map((t) => (
                    <TemplateCard
                        key={t.id}
                        template={t}
                        onEdit={handleEdit}
                        onToggleVisibility={handleToggleVisibility}
                        visibilityBusy={visibilityBusyId === t.id}
                    />
                ))}
            </div>
        );
    }

    return (
        <section className="my-templates" aria-labelledby="my-templates-title">
            <header className="my-templates__header">
                <h2 id="my-templates-title" className="my-templates__title">My templates</h2>
                {templates && templates.length > 0 && (
                    <Link to="/editor" className="my-templates__create">
                        <Plus size={14} strokeWidth={2} aria-hidden="true" />
                        Create template
                    </Link>
                )}
            </header>

            {visibilityError && <p className="my-templates__status" role="alert">{visibilityError}</p>}

            {content}

            {editingTemplate && (
                <EditTemplateModal
                    template={editingTemplate}
                    onClose={() => setEditingTemplate(null)}
                    onSave={handleSaveDetails}
                    error={saveError}
                    saving={saving}
                />
            )}
        </section>
    );
}
