import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import GhostLayer from '../components/GhostLayer';
import PlacedLayer from '../components/PlacedLayer';
import { getFootprint } from '../services/footprints';
import {
    ROTATION_STEP,
    checkPlacement,
    clampRotation,
    outlineOf,
    snapToGrid,
} from './placementGeometry';
import { buildPadMap, resolveTraces } from './routingGeometry';
import { BoardSurface, Dimensions, GridAndAxes } from './BoardScene';
import { Rulers, ViewReporter } from './Rulers';
import RoutingLayer from './RoutingLayer';
import RoutingTool from './RoutingTool';
import PreviewCapture from './PreviewCapture';

const FIT_MARGIN_MM = 14;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 60;
const ROUTING_TOOLS = ['traces', 'vias', 'text'];
const RIGHT_CLICK_SLOP_PX = 4;

const wrapRotation = (r) => (r > 180 ? r - 360 : r <= -180 ? r + 360 : r);

function coveredLeft(overlay, canvas) {
    if (!overlay) return 0;
    const o = overlay.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    if (o.bottom <= c.top || o.top >= c.bottom) return 0;
    return Math.max(0, Math.min(o.right, c.right) - c.left);
}

function FitToBoard({ width, height, outlinesRef, overlayRef }) {
    const { camera, size, controls, gl } = useThree();
    const fittedRef = useRef(null);

    useEffect(() => {
        const key = `${width}x${height}`;
        if (fittedRef.current === key || !controls || size.width === 0 || size.height === 0) return;
        fittedRef.current = key;

        let minX = 0;
        let minY = 0;
        let maxX = width;
        let maxY = height;
        for (const o of outlinesRef.current) {
            minX = Math.min(minX, o.bounds.minX);
            minY = Math.min(minY, o.bounds.minY);
            maxX = Math.max(maxX, o.bounds.maxX);
            maxY = Math.max(maxY, o.bounds.maxY);
        }

        const spanX = maxX - minX + FIT_MARGIN_MM * 2;
        const spanY = maxY - minY + FIT_MARGIN_MM * 2;
        const cx = (minX + maxX) / 2 - FIT_MARGIN_MM / 4;
        const cy = (minY + maxY) / 2 - FIT_MARGIN_MM / 4;

        const inset = coveredLeft(overlayRef?.current, gl.domElement);
        const zoom = Math.min((size.width - inset) / spanX, size.height / spanY);
        const x = cx - inset / 2 / zoom;

        camera.zoom = zoom;
        camera.position.set(x, cy, 100);
        camera.updateProjectionMatrix();
        controls.target.set(x, cy, 0);
        controls.update();
    }, [camera, controls, gl, size.width, size.height, width, height, outlinesRef, overlayRef]);

    return null;
}

function DragControls({ drag, setDrag, onDrop }) {
    const { gl } = useThree();
    const active = !!drag;

    useEffect(() => {
        if (!active) return;
        const el = gl.domElement;

        const onWheel = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            setDrag((d) => {
                if (!d || d.kind === 'via') return d;
                const next = d.rotation + dir * ROTATION_STEP;
                return { ...d, rotation: d.kind === 'text' ? wrapRotation(next) : clampRotation(next) };
            });
        };
        const onUp = () => onDrop();

        el.style.cursor = 'grabbing';
        el.addEventListener('wheel', onWheel, { passive: false, capture: true });
        window.addEventListener('pointerup', onUp);
        return () => {
            el.style.cursor = '';
            el.removeEventListener('wheel', onWheel, { capture: true });
            window.removeEventListener('pointerup', onUp);
        };
    }, [active, gl, setDrag, onDrop]);

    return null;
}

function BoardCanvas({
    board,
    selectedComponent,
    placedComponents,
    components,
    outlines,
    problemIds,
    onPlace,
    onMove,
    onDeselect,
    selectedInstanceId,
    onSelectInstance,
    tool,
    traces,
    vias,
    texts,
    routing,
    activeLayer,
    visibleLayers,
    toolSettings,
    selectedItem,
    onSelectItem,
    onMoveItem,
    onCommitRouting,
    onChangeLayer,
    onExitTool,
    captureRef,
    overlayRef,
    readOnly = false,
}) {
    const { width, height } = board;
    const [ghost, setGhost] = useState({ x: 0, y: 0, rotation: 0, visible: false });
    const [drag, setDrag] = useState(null);
    const dragRef = useRef(null);
    const suppressClickRef = useRef(false);
    const rightDownRef = useRef(null);
    const rulersRef = useRef(null);
    const outlinesRef = useRef(outlines);

    outlinesRef.current = outlines;
    const cx = width / 2;
    const cy = height / 2;
    const routingTool = ROUTING_TOOLS.includes(tool) ? tool : null;
    const interactive = !selectedComponent && !routingTool;

    const onMoveRef = useRef(onMove);
    const onMoveItemRef = useRef(onMoveItem);

    dragRef.current = drag;
    onMoveRef.current = onMove;
    onMoveItemRef.current = onMoveItem;

    const catalogById = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

    const livePlaced = useMemo(() => {
        if (drag?.kind !== 'part') return placedComponents;
        return placedComponents.map((p) =>
            p.instanceId === drag.instanceId ? { ...p, x: drag.x, y: drag.y, rotation: drag.rotation } : p
        );
    }, [placedComponents, drag]);

    const liveVias = useMemo(() => {
        if (drag?.kind !== 'via') return vias;
        return vias.map((v) => (v.id === drag.id ? { ...v, x: drag.x, y: drag.y } : v));
    }, [vias, drag]);

    const liveTexts = useMemo(() => {
        if (drag?.kind !== 'text') return texts;
        return texts.map((t) => (t.id === drag.id ? { ...t, x: drag.x, y: drag.y, rotation: drag.rotation } : t));
    }, [texts, drag]);

    const liveTraces = useMemo(() => {
        if (!drag || drag.kind === 'text') return routing.traces;
        return resolveTraces(traces, buildPadMap(livePlaced, catalogById), liveVias);
    }, [drag, routing.traces, traces, livePlaced, catalogById, liveVias]);

    const ghostCheck = useMemo(() => {
        if (!selectedComponent || !ghost.visible) return null;
        const points = outlineOf(ghost, getFootprint(selectedComponent.footprint));
        return checkPlacement(points, outlines, width, height);
    }, [selectedComponent, ghost, outlines, width, height]);

    const dragCheck = useMemo(() => {
        if (drag?.kind !== 'part') return null;
        const component = catalogById.get(drag.componentId);
        if (!component) return null;
        const points = outlineOf(drag, getFootprint(component.footprint));
        const others = outlines.filter((o) => o.instanceId !== drag.instanceId);
        return checkPlacement(points, others, width, height);
    }, [drag, catalogById, outlines, width, height]);

    const highlightedIds = useMemo(() => {
        const ids = new Set([...problemIds, ...(ghostCheck?.conflicts ?? []), ...(dragCheck?.conflicts ?? [])]);
        if (drag?.kind === 'part' && dragCheck) {
            if (dragCheck.valid) ids.delete(drag.instanceId);
            else ids.add(drag.instanceId);
        }
        return ids;
    }, [problemIds, ghostCheck, dragCheck, drag]);

    const handlePlace = (placement) => {
        const points = outlineOf(placement, getFootprint(selectedComponent.footprint));
        if (!checkPlacement(points, outlines, width, height).valid) return;
        onPlace(placement);
    };

    const handleDragStart = (placed, point) => {
        if (!interactive) return;
        onSelectInstance(placed.instanceId);
        setDrag({
            kind: 'part',
            instanceId: placed.instanceId,
            componentId: placed.componentId,
            offsetX: point.x - placed.x,
            offsetY: point.y - placed.y,
            originX: placed.x,
            originY: placed.y,
            originRotation: placed.rotation,
            x: placed.x,
            y: placed.y,
            rotation: placed.rotation,
        });
    };

    const handleItemDragStart = (kind, entity, point) => {
        if (!interactive) return;
        onSelectItem(kind, entity.id);
        const rotation = entity.rotation ?? 0;
        setDrag({
            kind,
            id: entity.id,
            offsetX: point.x - entity.x,
            offsetY: point.y - entity.y,
            originX: entity.x,
            originY: entity.y,
            originRotation: rotation,
            x: entity.x,
            y: entity.y,
            rotation,
        });
    };

    const handleDragMove = (point) => {
        setDrag((d) => d && {
            ...d,
            x: snapToGrid(point.x - d.offsetX),
            y: snapToGrid(point.y - d.offsetY),
        });
    };

    const handleDrop = useCallback(() => {
        const d = dragRef.current;
        if (!d) return;
        setDrag(null);

        const changed = d.x !== d.originX || d.y !== d.originY || d.rotation !== d.originRotation;
        if (!changed) return;

        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 0);

        if (d.kind === 'part') {
            onMoveRef.current(d.instanceId, { x: d.x, y: d.y, rotation: d.rotation });
        } else {
            const changes = d.kind === 'text' ? { x: d.x, y: d.y, rotation: d.rotation } : { x: d.x, y: d.y };
            onMoveItemRef.current(d.kind, d.id, changes);
        }
    }, []);

    const handleBoardClick = () => {
        if (suppressClickRef.current) return;
        onSelectInstance(null);
        onSelectItem(null);
    };

    const handleStagePointerDown = (e) => {
        rightDownRef.current = e.button === 2 ? { x: e.clientX, y: e.clientY } : null;
    };

    const handleStageContextMenu = (e) => {
        e.preventDefault();
        const start = rightDownRef.current;
        rightDownRef.current = null;
        if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > RIGHT_CLICK_SLOP_PX) return;
        if (routingTool) {
            onExitTool();
            return;
        }
        if (selectedComponent) onDeselect();
        if (selectedItem || selectedInstanceId) {
            onSelectInstance(null);
            onSelectItem(null);
        }
    };

    return (
        <div className="board-view">
            <Rulers ref={rulersRef} board={{ width, height }} />
            <div
                className="board-view__stage"
                onPointerDownCapture={handleStagePointerDown}
                onContextMenu={handleStageContextMenu}
            >
                <Canvas orthographic camera={{ position: [cx, cy, 100], zoom: 6 }}>
                    <color attach="background" args={['#0b0b0b']} />
                    <OrbitControls makeDefault enableRotate={false}
                        minZoom={MIN_ZOOM}
                        maxZoom={MAX_ZOOM}
                    />
                    <FitToBoard width={width} height={height} outlinesRef={outlinesRef} overlayRef={overlayRef} />
                    <ViewReporter rulersRef={rulersRef} />
                    <PreviewCapture captureRef={captureRef} width={width} height={height} />
                    <DragControls drag={drag} setDrag={setDrag} onDrop={handleDrop} />
                    <BoardSurface width={width} height={height} onClick={handleBoardClick} />
                    <GridAndAxes width={width} height={height} />
                    <Dimensions width={width} height={height} />
                    <PlacedLayer
                        placedComponents={placedComponents}
                        components={components}
                        selectedInstanceId={selectedInstanceId}
                        highlightedIds={highlightedIds}
                        drag={drag?.kind === 'part' ? drag : null}
                        draggable={interactive && !readOnly}
                        dimmed={!!routingTool}
                        onSelectInstance={(id) => {
                            onSelectItem(null);
                            onSelectInstance(id);
                        }}
                        onDragStart={handleDragStart}
                    />
                    <RoutingLayer
                        traces={liveTraces}
                        vias={liveVias}
                        texts={liveTexts}
                        activeLayer={activeLayer}
                        visibleLayers={visibleLayers}
                        problems={routing.problems}
                        selected={selectedItem}
                        interactive={interactive}
                        draggable={!readOnly}
                        onSelect={onSelectItem}
                        onDragStart={handleItemDragStart}
                    />
                    {drag && (
                        <mesh position={[cx, cy, 3]} onPointerMove={(e) => handleDragMove(e.point)}>
                            <planeGeometry args={[width * 3, height * 3]} />
                            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                        </mesh>
                    )}
                    {routingTool && (
                        <RoutingTool
                            key={routingTool}
                            tool={routingTool}
                            board={board}
                            activeLayer={activeLayer}
                            onChangeLayer={onChangeLayer}
                            settings={toolSettings}
                            padMap={routing.padMap}
                            traces={routing.traces}
                            vias={vias}
                            texts={texts}
                            items={routing.items}
                            netOf={routing.netOf}
                            onCommit={onCommitRouting}
                            onExit={onExitTool}
                        />
                    )}
                    <GhostLayer
                        selectedComponent={selectedComponent}
                        boardWidth={width}
                        boardHeight={height}
                        ghost={ghost}
                        setGhost={setGhost}
                        invalid={ghostCheck ? !ghostCheck.valid : false}
                        onPlace={handlePlace}
                        onDeselect={onDeselect}
                    />
                </Canvas>
            </div>
        </div>
    );
}

export default BoardCanvas;
