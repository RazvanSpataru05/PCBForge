import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import BoardCanvas from './canvas/BoardCanvas';
import { createEmptyBoard } from './logic/boardModel';
import {
    GRID_STEP,
    ROTATION_STEP,
    buildOutlines,
    checkPlacement,
    clampRotation,
    findPlacementProblems,
    outlineOf,
} from './logic/placementGeometry';
import { buildPadMap, detachAnchors, findInnerLayerItems, findRoutingProblems, resolveTraces } from './logic/routingGeometry';
import {
    DEFAULT_LAYER_COUNT,
    DEFAULT_TEXT_SIZE,
    DEFAULT_TRACE_WIDTH,
    LAYERS,
    SILK_LAYERS,
    VIA_SIZES,
    copperLayers,
    isInnerLayer,
} from './logic/layers';
import { getFootprint } from './logic/footprints';
import {
    createTemplate,
    getVersions,
    getVersion,
    createVersion,
    updateVersion,
    deleteVersion,
} from '../services/templateService';
import { getAllComponents } from '../services/componentService';
import { uploadTemplatePreview } from '../services/imageService';
import ComponentLibrary from './panels/ComponentLibrary';
import SaveTemplateModal from './modals/SaveTemplateModal';
import SaveVersionModal from './modals/SaveVersionModal';
import PropertiesPanel from './panels/PropertiesPanel';
import VersionsPanel from './panels/VersionsPanel';
import LayersPanel from './panels/LayersPanel';
import LayerReduceModal from './modals/LayerReduceModal';
import BomReceipt from './panels/BomReceipt';
import ToolRail from './panels/ToolRail';
import { Check, Eye, ReceiptEuro, TriangleAlert } from 'lucide-react';
import './EditorPage.css';
import usePageMeta from '../shared/usePageMeta';

const NUDGE_KEYS = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
};

const ROUTING_TOOLS = ['traces', 'vias', 'text'];
const ALL_LAYER_IDS = [...LAYERS.map((l) => l.id), ...SILK_LAYERS.map((l) => l.id)];

const DEFAULT_TOOL_SETTINGS = {
    traceWidth: DEFAULT_TRACE_WIDTH,
    viaSizeId: VIA_SIZES[0].id,
    viaSpan: { from: 'top', to: 'bottom' },
    textContent: 'TEXT',
    textSize: DEFAULT_TEXT_SIZE,
    textSide: 'top',
};

const wrapRotation = (r) => (r > 180 ? r - 360 : r <= -180 ? r + 360 : r);

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function EditorPage() {
    usePageMeta({ title: 'Editor' });
    const { templateId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedVersionId = Number(searchParams.get('version')) || null;
    const navigate = useNavigate();

    const [board, setBoard] = useState(createEmptyBoard());
    const [components, setComponents] = useState([]);
    const [bomOpen, setBomOpen] = useState(false);
    const [placedComponents, setPlacedComponents] = useState([]);
    const [traces, setTraces] = useState([]);
    const [vias, setVias] = useState([]);
    const [texts, setTexts] = useState([]);
    const [selectedComponent, setSelectedComponent] = useState(null);
    const [selectedComponentId, setSelectedComponentId] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);

    const [activeTool, setActiveTool] = useState('components');
    const [activeLayer, setActiveLayer] = useState('top');
    const [visibleLayers, setVisibleLayers] = useState(() => new Set(ALL_LAYER_IDS));
    const [toolSettings, setToolSettings] = useState(DEFAULT_TOOL_SETTINGS);

    const [versions, setVersions] = useState([]);
    const [currentVersion, setCurrentVersion] = useState(null);
    const [canEdit, setCanEdit] = useState(true);
    const [readOnly, setReadOnly] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const [dirty, setDirty] = useState(false);

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showVersionModal, setShowVersionModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const captureRef = useRef(null);
    const [previewAfterDelete, setPreviewAfterDelete] = useState(null);
    const libraryRef = useRef(null);
    const [layerRemoval, setLayerRemoval] = useState(null);

    const { width, height, layers: layerCount } = board;
    const libraryOpen = activeTool === 'components';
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

    const padMap = useMemo(() => buildPadMap(placedComponents, catalogById), [placedComponents, catalogById]);
    const resolvedTraces = useMemo(() => resolveTraces(traces, padMap, vias), [traces, padMap, vias]);
    const routing = useMemo(() => {
        const check = findRoutingProblems({
            padMap,
            traces: resolvedTraces,
            vias,
            texts,
            layerCount,
            width,
            height,
        });
        return { ...check, padMap, traces: resolvedTraces };
    }, [padMap, resolvedTraces, vias, texts, layerCount, width, height]);

    const routingProblemCount = routing.problems.size;
    const hasProblems = problemIds.size > 0 || routingProblemCount > 0;

    const markDirty = () => setDirty(true);

    const handleResizeBoard = (size) => {
        if (readOnly) return;
        setBoard((prev) => ({ ...prev, ...size }));
        markDirty();
    };

    const applyLayerCount = (count) => {
        setBoard((prev) => ({ ...prev, layers: count }));
        if (count !== 4) {
            if (isInnerLayer(activeLayer)) setActiveLayer('top');
            setToolSettings((s) => ({ ...s, viaSpan: { from: 'top', to: 'bottom' } }));
        }
        markDirty();
    };

    const handleChangeLayerCount = (count) => {
        if (readOnly || count === layerCount) return;
        if (count < layerCount) {
            const removal = findInnerLayerItems(resolvedTraces, vias);
            const total = removal.viaIds.size + removal.innerTraceIds.size + removal.linkedTraceIds.size;
            if (total > 0) {
                setLayerRemoval(removal);
                return;
            }
        }
        applyLayerCount(count);
    };

    const handleConfirmLayerReduce = () => {
        const { viaIds, innerTraceIds, linkedTraceIds } = layerRemoval;
        const removed = (id) => innerTraceIds.has(id) || linkedTraceIds.has(id);
        setVias((prev) => prev.filter((v) => !viaIds.has(v.id)));
        setTraces(detachAnchors(
            resolvedTraces.filter((t) => !removed(t.id)),
            (a) => a.type === 'trace' && removed(a.id)
        ));
        setSelectedItem(null);
        setLayerRemoval(null);
        applyLayerCount(2);
    };

    const handlePlace = (data) => {
        if (readOnly) return;
        setPlacedComponents((prev) => [...prev, { instanceId: crypto.randomUUID(), ...data }]);
        markDirty();
    };

    const handleSelectInstance = (id) => {
        setSelectedComponentId(id);
        if (id) {
            setSelectedComponent(null);
            setSelectedItem(null);
            setBomOpen(false);
        }
    };

    const handleSelectItem = (kind, id) => {
        setSelectedItem(kind ? { kind, id } : null);
        if (kind) {
            setSelectedComponentId(null);
            setBomOpen(false);
        }
    };

    const handleSelectFromLibrary = (component) => {
        setSelectedComponent(component);
        if (component) {
            setSelectedComponentId(null);
            setSelectedItem(null);
        }
    };

    const handleSelectTool = (tool) => {
        const next = tool === activeTool ? null : tool;
        setActiveTool(next);
        setSelectedComponent(null);
        if (ROUTING_TOOLS.includes(next)) {
            setSelectedComponentId(null);
            setSelectedItem(null);
        }
    };

    const handleDelete = () => {
        if (readOnly || !selectedComponentId) return;
        setPlacedComponents((prev) => prev.filter((p) => p.instanceId !== selectedComponentId));
        setTraces(detachAnchors(resolvedTraces, (a) => a.type === 'pad' && a.part === selectedComponentId));
        setSelectedComponentId(null);
        markDirty();
    };

    const handleMove = (instanceId, changes) => {
        if (readOnly) return false;
        const placed = placedComponents.find((p) => p.instanceId === instanceId);
        const component = placed && catalogById.get(placed.componentId);
        if (!component) return false;

        const next = { ...placed, ...changes };
        const points = outlineOf(next, getFootprint(component.footprint));
        const others = outlines.filter((o) => o.instanceId !== instanceId);
        if (!checkPlacement(points, others, width, height).valid) return false;

        setPlacedComponents((prev) => prev.map((p) => (p.instanceId === instanceId ? next : p)));
        markDirty();
        return true;
    };

    const updateCollection = (kind, update) => {
        if (kind === 'trace') setTraces(update);
        if (kind === 'via') setVias(update);
        if (kind === 'text') setTexts(update);
    };

    const handleUpdateItem = (kind, id, changes) => {
        if (readOnly) return;
        updateCollection(kind, (prev) => prev.map((x) => (x.id === id ? { ...x, ...changes } : x)));
        markDirty();
    };

    const handleDeleteItem = () => {
        if (readOnly || !selectedItem) return;
        const { kind, id } = selectedItem;
        if (kind === 'text') setTexts((prev) => prev.filter((x) => x.id !== id));
        if (kind === 'via') setVias((prev) => prev.filter((x) => x.id !== id));
        if (kind !== 'text') {
            const remaining = kind === 'trace' ? resolvedTraces.filter((t) => t.id !== id) : resolvedTraces;
            setTraces(detachAnchors(remaining, (a) => a.type === kind && a.id === id));
        }
        setSelectedItem(null);
        markDirty();
    };

    const handleCommitRouting = ({ traces: newTraces = [], vias: newVias = [], texts: newTexts = [], attach = null }) => {
        if (readOnly) return;
        setTraces((prev) => {
            const updated = attach
                ? prev.map((t) => (t.id === attach.traceId ? { ...t, [attach.end]: { type: 'via', id: attach.viaId } } : t))
                : prev;
            return newTraces.length ? [...updated, ...newTraces] : updated;
        });
        if (newVias.length) setVias((prev) => [...prev, ...newVias]);
        if (newTexts.length) setTexts((prev) => [...prev, ...newTexts]);
        markDirty();
    };

    const handleToggleLayer = (id) => {
        setVisibleLayers((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleSelectLayer = (id) => {
        setActiveLayer(id);
        setVisibleLayers((prev) => (prev.has(id) ? prev : new Set([...prev, id])));
    };

    useEffect(() => {
        const onKey = (e) => {
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (layerRemoval || e.target.closest?.('.modal-backdrop')) return;

            if (/^[1-4]$/.test(e.key) && !ROUTING_TOOLS.includes(activeTool)) {
                const layer = copperLayers(layerCount)[Number(e.key) - 1];
                if (layer) handleSelectLayer(layer.id);
                return;
            }

            if (selectedItem) {
                if (e.key === 'Delete' || e.key === 'Backspace') handleDeleteItem();
                if (e.key === 'Escape') setSelectedItem(null);

                const list = selectedItem.kind === 'via' ? vias : selectedItem.kind === 'text' ? texts : null;
                const entity = list?.find((x) => x.id === selectedItem.id);
                if (!entity) return;

                if (NUDGE_KEYS[e.key]) {
                    e.preventDefault();
                    const [dx, dy] = NUDGE_KEYS[e.key];
                    const step = e.shiftKey ? GRID_STEP * 10 : GRID_STEP;
                    handleUpdateItem(selectedItem.kind, entity.id, { x: entity.x + dx * step, y: entity.y + dy * step });
                }
                if (selectedItem.kind === 'text' && (e.key === 'r' || e.key === 'R')) {
                    const dir = e.shiftKey ? -1 : 1;
                    handleUpdateItem('text', entity.id, { rotation: wrapRotation(entity.rotation + dir * ROTATION_STEP) });
                }
                return;
            }

            if (!selectedComponentId) return;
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
    const selectedEntity = selectedItem
        ? (selectedItem.kind === 'trace' ? resolvedTraces : selectedItem.kind === 'via' ? vias : texts)
            .find((x) => x.id === selectedItem.id)
        : null;

    useEffect(() => {
        const reset = () => {
            setTraces([]);
            setVias([]);
            setTexts([]);
            setSelectedComponentId(null);
            setSelectedItem(null);
        };

        if (!templateId) {
            setBoard(createEmptyBoard());
            setPlacedComponents([]);
            reset();
            setVersions([]);
            setCurrentVersion(null);
            setCanEdit(true);
            setReadOnly(false);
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
                setReadOnly(list.isOwner === false);
                if (list.isOwner === false) {
                    setActiveTool(null);
                    setSelectedComponent(null);
                }
                setCurrentVersion(version);
                setBoard({
                    width: version.board.width,
                    height: version.board.height,
                    layers: version.board.layers || DEFAULT_LAYER_COUNT,
                });
                setPlacedComponents(version.placedComponents);
                reset();
                setTraces(version.traces ?? []);
                setVias(version.vias ?? []);
                setTexts(version.texts ?? []);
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
        board: { width, height, layers: layerCount },
        placedComponents,
        traces: resolvedTraces,
        vias,
        texts,
    });
    
    // saves the preview of a template 
    const refreshPreview = async (id, action = 'Saved') => {
        try {
            const blob = await captureRef.current?.();
            if (blob) await uploadTemplatePreview(id, blob);
        } catch (err) {
            setSaveError(`${action}, but the preview was not updated: ${err.message}`);
        }
    };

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
            await refreshPreview(id);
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
            await refreshPreview(templateId);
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
            if (currentVersion.versionNumber === nextVersionNumber - 1) await refreshPreview(templateId);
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
        const isLatest = version.versionNumber === nextVersionNumber - 1;
        const reopens = isCurrent || isLatest;
        const notes = [
            isLatest && !isCurrent && ' The editor will open the version before it to update the template preview.',
            reopens && dirty && ' Your unsaved changes will be lost too.',
        ].filter(Boolean).join('');
        if (!window.confirm(`Delete ${version.name}? This cannot be undone.${notes}`)) return;

        setSaving(true);
        setSaveError(null);
        try {
            await deleteVersion(templateId, version.id);
            if (reopens) {
                setDirty(false);
                setPreviewAfterDelete(isLatest ? version.id : null);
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

    useEffect(() => {
        if (previewAfterDelete === null || loading || !currentVersion) return undefined;
        if (versions.some((v) => v.id === previewAfterDelete)) return undefined;
        if (currentVersion.versionNumber !== nextVersionNumber - 1) return undefined;
        let cancelled = false;
        const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

        (async () => {
            for (let i = 0; i < 30 && !captureRef.current; i++) await nextFrame();
            await nextFrame();
            await nextFrame();
            if (cancelled) return;
            setPreviewAfterDelete(null);
            await refreshPreview(templateId, 'Deleted');
        })();

        return () => {
            cancelled = true;
        };
    }, [previewAfterDelete, loading, currentVersion, versions, nextVersionNumber, templateId]);

    if (loading) return <div className="editor__state">Loading template…</div>;
    if (loadError) return <div className="editor__state editor__state--error">{loadError}</div>;

    const saveLabel = saving ? 'Saving…' : !templateId ? 'Create template' : 'Save';
    const showSaveError = saveError && !showCreateModal && !showVersionModal;
    const problemMessage = [
        problemIds.size > 0 && `${plural(problemIds.size, 'part')} overlap or leave the board`,
        routingProblemCount > 0 && `${plural(routingProblemCount, 'routing issue')}`,
    ].filter(Boolean).join(', ');

    return (
        <div className="editor">
            <header className="editor__bar">
                <div className="editor__bar-info">
                    <span className="editor__title">
                        {currentVersion ? currentVersion.name : 'New board'}
                    </span>
                    <span className="editor__chip mono">{width} × {height} mm</span>
                    <span className="editor__chip">{layerCount} layers</span>
                </div>

                <div className="editor__bar-status" aria-live="polite">
                    {hasProblems ? (
                        <span className="editor__status editor__status--alert">
                            <TriangleAlert size={14} strokeWidth={1.75} />
                            {problemMessage}
                        </span>
                    ) : showSaveError ? (
                        <span className="editor__status editor__status--alert">
                            <TriangleAlert size={14} strokeWidth={1.75} />
                            {saveError}
                        </span>
                    ) : readOnly ? (
                        <span className="editor__status">
                            <Eye size={14} strokeWidth={1.75} />
                            Read-only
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
                    className="editor__bom-toggle"
                    aria-pressed={bomOpen}
                    onClick={() => setBomOpen((open) => !open)}
                >
                    <ReceiptEuro size={14} strokeWidth={1.75} />
                    BOM
                </button>

                {!readOnly && (
                    <button
                        type="button"
                        className="editor__save"
                        onClick={handleSaveClick}
                        disabled={saving || hasProblems || (!!templateId && !dirty)}
                    >
                        {saveLabel}
                    </button>
                )}
            </header>

            <div className={readOnly ? 'editor__body editor__body--readonly' : 'editor__body'}>
                {!readOnly && <ToolRail activeTool={activeTool} onSelectTool={handleSelectTool} />}

                {libraryOpen && (
                    <ComponentLibrary
                        ref={libraryRef}
                        components={components}
                        selectedId={selectedComponent?.id}
                        onSelect={handleSelectFromLibrary}
                    />
                )}

                <div className="editor__canvas">
                    <BoardCanvas
                        board={board}
                        captureRef={captureRef}
                        overlayRef={libraryRef}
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
                        tool={activeTool}
                        traces={traces}
                        vias={vias}
                        texts={texts}
                        routing={routing}
                        activeLayer={activeLayer}
                        visibleLayers={visibleLayers}
                        toolSettings={toolSettings}
                        selectedItem={selectedItem}
                        onSelectItem={handleSelectItem}
                        onMoveItem={handleUpdateItem}
                        onCommitRouting={handleCommitRouting}
                        onChangeLayer={handleSelectLayer}
                        onExitTool={() => setActiveTool(null)}
                        readOnly={readOnly}
                    />
                </div>

                {bomOpen && (
                    <BomReceipt
                        title={currentVersion ? currentVersion.name : 'New board'}
                        board={board}
                        layerCount={layerCount}
                        placedComponents={placedComponents}
                        componentsById={catalogById}
                        dirty={dirty}
                        onClose={() => setBomOpen(false)}
                    />
                )}

                <div className="editor__sidebar">
                    <fieldset className="editor__fieldset" disabled={readOnly}>
                        <PropertiesPanel
                            placed={selectedPlaced}
                            component={selectedCatalog}
                            board={board}
                            partCount={placedComponents.length}
                            onResizeBoard={handleResizeBoard}
                            onChangeLayerCount={handleChangeLayerCount}
                            onDelete={handleDelete}
                            tool={activeTool}
                            toolSettings={toolSettings}
                            onChangeToolSettings={(changes) => setToolSettings((s) => ({ ...s, ...changes }))}
                            activeLayer={activeLayer}
                            selectedItem={selectedItem}
                            item={selectedEntity}
                            itemProblem={selectedItem ? routing.problems.has(`${selectedItem.kind}:${selectedItem.id}`) : false}
                            onUpdateItem={(changes) => handleUpdateItem(selectedItem.kind, selectedItem.id, changes)}
                            onDeleteItem={handleDeleteItem}
                            counts={{ traces: traces.length, vias: vias.length, texts: texts.length }}
                        />
                    </fieldset>

                    <LayersPanel
                        layerCount={layerCount}
                        activeLayer={activeLayer}
                        visibleLayers={visibleLayers}
                        onSelectLayer={handleSelectLayer}
                        onToggleLayer={handleToggleLayer}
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

            {layerRemoval && (
                <LayerReduceModal
                    removal={layerRemoval}
                    onCancel={() => setLayerRemoval(null)}
                    onConfirm={handleConfirmLayerReduce}
                />
            )}
        </div>
    );
}

export default EditorPage;
