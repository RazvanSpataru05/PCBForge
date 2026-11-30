import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BoardCanvas from './BoardCanvas';
import { createEmptyBoard } from './boardModel';
import { createTemplate, updateTemplate, getTemplate } from '../services/templateService';
import { getAllComponents } from '../services/componentService';
import ComponentLibrary from '../components/ComponentLibrary';
import SaveTemplateModal from '../components/SaveTemplateModal';
import PropertiesPanel from '../components/PropertiesPanel';

function EditorPage() {
    const [board, setBoard] = useState(createEmptyBoard());
    const [components, setComponents] = useState([]);
    const [placedComponents, setPlacedComponents] = useState([]);
    const [selectedComponent, setSelectedComponent] = useState(null);

    const [showSavedModal, setShowSavedModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);

    const { templateId } = useParams();
    const navigate = useNavigate();
    const loadedIdRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const [dirty, setDirty] = useState(false);

    // state for removing components from board
    const [selectedComponentId, setSelectedComponentId] = useState(null);

    const handlePlace = (data) => {
        setPlacedComponents((prev) => [...prev, { instanceId: crypto.randomUUID(), ...data }]);
        setDirty(true);
    };

    const handleSelectInstance = (id) => {
        setSelectedComponentId(id);
        if (id) setSelectedComponent(null);
    };

    const handleSelectFromLibrary = (component) => {
        setSelectedComponent(component);
        if (component) setSelectedComponentId(null);
    };


    // when a component is deleted
    const handleDelete = () => {
        if (!selectedComponentId) return;
        setPlacedComponents((prev) => prev.filter((p) => p.instanceId != selectedComponentId));
        setSelectedComponentId(null);
        setDirty(true);
    };

    useEffect(() => {
        if (!selectedComponentId) return;

        const onKey = (e) => {
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return; 
            if (e.key === 'Delete' || e.key === 'Backspace') handleDelete();
            if (e.key === 'Escape') setSelectedComponentId(null);
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selectedComponentId]);

    const selectedPlaced = placedComponents.find((p) => p.instanceId === selectedComponentId);
    const selectedCatalog = components.find((c) => c.id === selectedPlaced?.componentId);

    useEffect(() => {
        if (!templateId) return;
        if (loadedIdRef.current === Number(templateId)) return;

        let cancelled = false;
        setLoading(true);
        setLoadError(null);

        getTemplate(templateId)
            .then((data) => {
                if (cancelled) return;

                setBoard((prev) => ({
                    ...prev,
                    board: { ...prev.board, width: data.board.width, height: data.board.height },
                }));
                setPlacedComponents(data.placedComponents);
                loadedIdRef.current = data.id;
                setDirty(false);
            })
            .catch((err) => {
                if (!cancelled) setLoadError(err.message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [templateId]);

    useEffect(() => {
        if (!dirty) return;

        const handler = (e) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);

    }, [dirty]);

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
            loadedIdRef.current = id;
            setDirty(false);
            setShowSavedModal(false);
            navigate(`/editor/${id}`, { replace: true });

            setDirty(false);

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
            setDirty(false);

        } catch (err) {
            setSaveError(err.message);

        } finally {
            setSaving(false);
        }
    };

    const handleSaveClick = () => {
        if (!templateId) {
            setSaveError(null);
            setShowSavedModal(true);
        } else {
            handleUpdate();
        }
    };

    if (loading) return <div>Loading template...</div>;
    if (loadError) return <div style={{ color: '#ff6b6b', padding: 16 }}>{loadError}</div>;

    return (
        <>
            <div style={{ padding: 8 }}>
                <button onClick={handleSaveClick} disabled={saving}>
                    {saving ? 'Saving...' : !templateId ? 'Create Template' : 'Save Template'}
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
                    onSelect={handleSelectFromLibrary}
                />
                <main>
                    <BoardCanvas
                        board={board}
                        selectedComponent={selectedComponent}
                        components={components}
                        placedComponents={placedComponents}
                        onPlace={handlePlace}
                        onDeselect={() => setSelectedComponent(null)}
                        selectedInstanceId={selectedComponentId}
                        onSelectInstance={handleSelectInstance}
                    />
                </main>

                <SaveTemplateModal
                    open={showSavedModal}
                    onClose={() => setShowSavedModal(false)}
                    onSubmit={handleSave}
                    error={saveError}
                    saving={saving}
                />

                <PropertiesPanel
                    placed={selectedPlaced}
                    component={selectedCatalog}
                    onDelete={handleDelete}
                />
            </div>
        </>
    );
}

export default EditorPage;