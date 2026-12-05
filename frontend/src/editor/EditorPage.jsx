import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import BoardCanvas from './BoardCanvas';
import { createEmptyBoard } from './boardModel';
import {
    GRID_STEP,
    ROTATION_STEP,
    buildOutlines,
    checkPlacement,
    clampRotation,
    findPlacementProblems,
    outlineOf,
} from './placementGeometry';
import { getFootprint } from '../services/footprints';
import {
    createTemplate,
    getVersions,
    getVersion,
    createVersion,
    updateVersion,
    deleteVersion,
} from '../services/templateService';
import { getAllComponents } from '../services/componentService';
import ComponentLibrary from '../components/ComponentLibrary';
import SaveTemplateModal from '../components/SaveTemplateModal';
import SaveVersionModal from '../components/SaveVersionModal';
import PropertiesPanel from '../components/PropertiesPanel';
import VersionsPanel from '../components/VersionsPanel';
import ToolRail from './ToolRail';
import { Check, TriangleAlert } from 'lucide-react';
import './EditorPage.css';

const NUDGE_KEYS = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
};

function EditorPage() {
    const { templateId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedVersionId = Number(searchParams.get('version')) || null;
    const navigate = useNavigate();

    const [board, setBoard] = useState(createEmptyBoard());
    const [components, setComponents] = useState([]);
    const [placedComponents, setPlacedComponents] = useState([]);
    const [selectedComponent, setSelectedComponent] = useState(null);
    const [selectedComponentId, setSelectedComponentId] = useState(null);

    const [versions, setVersions] = useState([]);
    const [currentVersion, setCurrentVersion] = useState(null);
    const [canEdit, setCanEdit] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);

    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const [dirty, setDirty] = useState(false);

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showVersionModal, setShowVersionModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const [libraryOpen, setLibraryOpen] = useState(true);

    const { width, height } = board.board;
    const nextVersionNumber = Math.max(0, ...versions.map((v) => v.versionNumber)) + 1;

    const catalogById = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);
    const outlines = useMemo(
        () => buildOutlines(placedComponents, catalogById),
        [placedComponents, catalogById]
    );
    const problemIds = useMemo(
        () => findPlacementProblems(outlines, width, height),
        [outlines, width, height]
    );
    const hasProblems = problemIds.size > 0;

    const handleResizeBoard = (size) => {
        setBoard((prev) => ({ ...prev, board: size }));
        setDirty(true);
    };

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

    const handleDelete = () => {
        if (!selectedComponentId) return;
        setPlacedComponents((prev) => prev.filter((p) => p.instanceId !== selectedComponentId));
        setSelectedComponentId(null);
        setDirty(true);
    };

    const handleMove = (instanceId, changes) => {
        const placed = placedComponents.find((p) => p.instanceId === instanceId);
        const component = placed && catalogById.get(placed.componentId);
        if (!component) return false;

        const next = { ...placed, ...changes };
        const points = outlineOf(next, getFootprint(component.footprint));
        const others = outlines.filter((o) => o.instanceId !== instanceId);
        if (!checkPlacement(points, others, width, height).valid) return false;

        setPlacedComponents((prev) => prev.map((p) => (p.instanceId === instanceId ? next : p)));
        setDirty(true);
        return true;
    };

    useEffect(() => {
        if (!selectedComponentId) return;

        const onKey = (e) => {
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.key === 'Delete' || e.key === 'Backspace') handleDelete();
            if (e.key === 'Escape') setSelectedComponentId(null);

            const placed = placedComponents.find((p) => p.instanceId === selectedComponentId);
            if (!placed) return;

            if (NUDGE_KEYS[e.key]) {
                e.preventDefault();
                const [dx, dy] = NUDGE_KEYS[e.key];
                const step = e.shiftKey ? GRID_STEP * 10 : GRID_STEP;
                handleMove(placed.instanceId, { x: placed.x + dx * step, y: placed.y + dy * step });
            }

            if (e.key === 'r' || e.key === 'R') {
                const dir = e.shiftKey ? -1 : 1;
                handleMove(placed.instanceId, { rotation: clampRotation(placed.rotation + dir * ROTATION_STEP) });
            }
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const selectedPlaced = placedComponents.find((p) => p.instanceId === selectedComponentId);
    const selectedCatalog = components.find((c) => c.id === selectedPlaced?.componentId);

    useEffect(() => {
        if (!templateId) {
            setBoard(createEmptyBoard());
            setPlacedComponents([]);
            setVersions([]);
            setCurrentVersion(null);
            setCanEdit(true);
            setSelectedComponentId(null);
            setLoadError(null);
            setDirty(false);
            return;
        }

        let cancelled = false;
        setLoading(true);
        setLoadError(null);

        (async () => {
            try {
                const list = await getVersions(templateId);
                const target =
                    list.versions.find((v) => v.id === requestedVersionId) ??
                    list.versions[list.versions.length - 1];

                const version = await getVersion(templateId, target.id);
                if (cancelled) return;

                setVersions(list.versions);
                setCanEdit(list.canEdit);
                setCurrentVersion(version);
                setBoard((prev) => ({
                    ...prev,
                    board: { width: version.board.width, height: version.board.height },
                }));
                setPlacedComponents(version.placedComponents);
                setSelectedComponentId(null);
                setDirty(false);
            } catch (err) {
                if (!cancelled) setLoadError(err.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [templateId, requestedVersionId, reloadKey]);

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
            .catch((err) => console.error(err));
    }, []);

    const buildBoardPayload = () => ({
        board: { width, height },
        placedComponents,
    });

    const confirmDiscard = () =>
        !dirty || window.confirm('You have unsaved changes. Discard them?');

    const handleSaveClick = () => {
        setSaveError(null);
        if (!templateId) setShowCreateModal(true);
        else setShowVersionModal(true);
    };

    const handleCreateTemplate = async (name, description) => {
        setSaving(true);
        setSaveError(null);
        try {
            const id = await createTemplate({ name, description, ...buildBoardPayload() });
            setDirty(false);
            setShowCreateModal(false);
            navigate(`/editor/${id}`, { replace: true });
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleSaveAsNewVersion = async (name) => {
        setSaving(true);
        setSaveError(null);
        try {
            const versionId = await createVersion(templateId, {
                name: name || null,
                ...buildBoardPayload(),
            });
            setDirty(false);
            setShowVersionModal(false);
            setSearchParams({ version: String(versionId) });
            setReloadKey((k) => k + 1);
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleOverwriteVersion = async () => {
        setSaving(true);
        setSaveError(null);
        try {
            await updateVersion(templateId, currentVersion.id, buildBoardPayload());
            setDirty(false);
            setShowVersionModal(false);
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleSelectVersion = (versionId) => {
        if (!confirmDiscard()) return;
        setSearchParams({ version: String(versionId) });
    };

    const handleDeleteVersion = async (version) => {
        const isCurrent = version.id === currentVersion?.id;
        const warning = isCurrent && dirty ? ' Your unsaved changes will be lost too.' : '';
        if (!window.confirm(`Delete ${version.name}? This cannot be undone.${warning}`)) return;

        setSaving(true);
        setSaveError(null);
        try {
            await deleteVersion(templateId, version.id);
            if (isCurrent) {
                setDirty(false);
                setSearchParams({});
                setReloadKey((k) => k + 1);
            } else {
                setVersions((prev) => prev.filter((v) => v.id !== version.id));
            }
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="editor__state">Loading template…</div>;
    if (loadError) return <div className="editor__state editor__state--error">{loadError}</div>;

    const saveLabel = saving ? 'Saving…' : !templateId ? 'Create template' : 'Save';
    const showSaveError = saveError && !showCreateModal && !showVersionModal;

    return (
        <div className="editor">
            <header className="editor__bar">
                <div className="editor__bar-info">
                    <span className="editor__title">
                        {currentVersion ? currentVersion.name : 'New board'}
                    </span>
                    <span className="editor__chip mono">{width} × {height} mm</span>
                </div>

                <div className="editor__bar-status" aria-live="polite">
                    {hasProblems ? (
                        <span className="editor__status editor__status--alert">
                            <TriangleAlert size={14} strokeWidth={1.75} />
                            {problemIds.size} part{problemIds.size === 1 ? '' : 's'} overlap or leave the board
                        </span>
                    ) : showSaveError ? (
                        <span className="editor__status editor__status--alert">
                            <TriangleAlert size={14} strokeWidth={1.75} />
                            {saveError}
                        </span>
                    ) : dirty ? (
                        <span className="editor__status editor__status--dirty">Unsaved changes</span>
                    ) : templateId ? (
                        <span className="editor__status">
                            <Check size={14} strokeWidth={1.75} />
                            Saved
                        </span>
                    ) : null}
                </div>

                <button
                    type="button"
                    className="editor__save"
                    onClick={handleSaveClick}
                    disabled={saving || hasProblems || (!!templateId && !dirty)}
                >
                    {saveLabel}
                </button>
            </header>

            <div className={`editor__body${libraryOpen ? '' : ' editor__body--drawer-closed'}`}>
                <ToolRail
                    activeTool={libraryOpen ? 'components' : null}
                    onSelectTool={() => {
                        if (libraryOpen) setSelectedComponent(null);
                        setLibraryOpen(!libraryOpen);
                    }}
                />

                {libraryOpen && (
                    <ComponentLibrary
                        components={components}
                        selectedId={selectedComponent?.id}
                        onSelect={handleSelectFromLibrary}
                    />
                )}

                <div className="editor__canvas">
                    <BoardCanvas
                        board={board}
                        selectedComponent={selectedComponent}
                        components={components}
                        placedComponents={placedComponents}
                        outlines={outlines}
                        problemIds={problemIds}
                        onPlace={handlePlace}
                        onMove={handleMove}
                        onDeselect={() => setSelectedComponent(null)}
                        selectedInstanceId={selectedComponentId}
                        onSelectInstance={handleSelectInstance}
                    />
                </div>

                <div className="editor__sidebar">
                    <PropertiesPanel
                        placed={selectedPlaced}
                        component={selectedCatalog}
                        board={{ width, height }}
                        partCount={placedComponents.length}
                        onResizeBoard={handleResizeBoard}
                        onDelete={handleDelete}
                    />

                    <VersionsPanel
                        versions={versions}
                        currentVersionId={currentVersion?.id}
                        canEdit={canEdit}
                        busy={saving}
                        onSelect={handleSelectVersion}
                        onDelete={handleDeleteVersion}
                    />
                </div>
            </div>

            <SaveTemplateModal
                open={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onSubmit={handleCreateTemplate}
                error={saveError}
                saving={saving}
            />

            {showVersionModal && currentVersion && (
                <SaveVersionModal
                    currentVersionName={currentVersion.name}
                    nextVersionNumber={nextVersionNumber}
                    canOverwrite={canEdit}
                    saving={saving}
                    error={saveError}
                    onSaveAsNew={handleSaveAsNewVersion}
                    onOverwrite={handleOverwriteVersion}
                    onClose={() => setShowVersionModal(false)}
                />
            )}
        </div>
    );
}

export default EditorPage;
