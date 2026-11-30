import { useEffect, useState } from 'react';
import BoardCanvas from './BoardCanvas';
import { createEmptyBoard } from './boardModel';
import { createTemplate, updateTemplate } from '../services/templateService';
import { getAllComponents } from '../services/componentService';
import ComponentLibrary from '../components/ComponentLibrary';
import SaveTemplateModal from '../components/SaveTemplateModal';

function EditorPage() {
    const [board, setBoard] = useState(createEmptyBoard());
    const [components, setComponents] = useState([]);
    const [placedComponents, setPlacedComponents] = useState([]);
    const [selectedComponent, setSelectedComponent] = useState(null);

    const [showSavedModal, setShowSavedModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const [templateId, setTemplateId] = useState(null);

    const handlePlace = (data) =>
        setPlacedComponents((prev) => [...prev, { instanceId: crypto.randomUUID(), ...data }]);

    useEffect(() => {
        getAllComponents()
            .then(setComponents)
            .catch(err => console.error(err));
    }, []);

    const { width, height } = board.board;
    const buildBoardPayload = () => ({
        board: { width, height },
        placedComponents,
    });

    const handleSave = async (name, description) => {
        setSaving(true);
        const dto = {
            name,
            description,
            ...buildBoardPayload(),
        };

        try {
            const id = await createTemplate(dto);
            setTemplateId(id);
            setShowSavedModal(false);

        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleUpdate = async () => {
        setSaving(true);
        setSaveError(null);
        try {
            await updateTemplate(templateId, buildBoardPayload());

        } catch (err) {
            setSaveError(err.message);

        } finally {
            setSaving(false);
        }
    };

    const handleSaveClick = () => {
        if (templateId === null) {
            setSaveError(null);
            setShowSavedModal(true);
        } else {
            handleUpdate();
        }
    };

    return (
        <>
            <div style={{ padding: 8 }}>
                <button onClick={handleSaveClick} disabled={saving}>
                    {saving ? 'Saving...' : templateId === null ? 'Create Template' : 'Save Template'}
                </button>
                {saveError && !showSavedModal && (
                    <span style={{ color: '#ff6b6b', marginLeft: 8 }}>{saveError}</span>
                )}
            </div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: '260px 1fr 280px',
                gridTemplateRows: 'minmax(0, 1fr)',
                height: '90vh'
            }}>
                <ComponentLibrary
                    components={components}
                    selectedId={selectedComponent?.id}
                    onSelect={setSelectedComponent}
                />
                <main>
                    <BoardCanvas
                        board={board}
                        selectedComponent={selectedComponent}
                        components={components}
                        placedComponents={placedComponents}
                        onPlace={handlePlace}
                        onDeselect={() => setSelectedComponent(null)}
                    />
                </main>

                <SaveTemplateModal
                    open={showSavedModal}
                    onClose={() => setShowSavedModal(false)}
                    onSubmit={handleSave}
                    error={saveError}
                    saving={saving}
                />

                <aside>Properties</aside>
            </div>
        </>
    );
}

export default EditorPage;