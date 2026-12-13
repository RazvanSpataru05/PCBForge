import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { setTemplateVisibility, updateTemplateDetails } from '../services/templateService';
import TemplateCard from './TemplateCard';
import EditTemplateModal from './EditTemplateModal';
import '../styles/MyTemplatesSection.css';

export default function MyTemplatesSection({ templates, setTemplates, error }) {
    const [editingTemplate, setEditingTemplate] = useState(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);

    const patchTemplate = (id, changes) =>
        setTemplates((prev) => prev.map((t) => (t.id === id ? { ...t, ...changes } : t)));

    const handleEdit = (template) => {
        setSaveError(null);
        setEditingTemplate(template);
    };

    const handleSave = async ({ name, description, isPublic, price }) => {
        const template = editingTemplate;
        setSaving(true);
        setSaveError(null);
        try {
            if (name !== template.name || description !== (template.description ?? '')) {
                await updateTemplateDetails(template.id, { name, description });
                patchTemplate(template.id, { name, description });
            }
            const priceChanged = price !== null && price !== (template.price ?? null);
            if (isPublic !== !!template.isPublic || priceChanged) {
                await setTemplateVisibility(template.id, isPublic, price);
                patchTemplate(template.id, { isPublic, price: price ?? template.price });
            }
            setEditingTemplate(null);
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDeleted = (id) => {
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        setEditingTemplate(null);
    };

    const handleVersionsChanged = (count) => patchTemplate(editingTemplate.id, { versionCount: count });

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
                    <TemplateCard key={t.id} template={t} onEdit={handleEdit} />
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

            {content}

            {editingTemplate && (
                <EditTemplateModal
                    template={editingTemplate}
                    onClose={() => setEditingTemplate(null)}
                    onSave={handleSave}
                    onDeleted={handleDeleted}
                    onVersionsChanged={handleVersionsChanged}
                    error={saveError}
                    saving={saving}
                />
            )}
        </section>
    );
}
