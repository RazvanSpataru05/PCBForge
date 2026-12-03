import { useState } from 'react';
import { getTemplate } from '../services/templateService';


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
        <div className="edit-template-modal">
            <form className="edit-template-form">
                <h3>Edit template</h3>
            </form>
        </div>

    );
    
}