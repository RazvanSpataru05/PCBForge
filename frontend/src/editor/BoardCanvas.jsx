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
import { BoardSurface, Dimensions, GridAndAxes } from './BoardScene';
import { Rulers, ViewReporter } from './Rulers';

const FIT_MARGIN_MM = 14;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 60;

function FitToBoard({ width, height, outlinesRef }) {
    const { camera, size, controls } = useThree();

    useEffect(() => {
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

        camera.zoom = Math.min(size.width / spanX, size.height / spanY);
        camera.position.set(cx, cy, 100);
        camera.updateProjectionMatrix();
        if (controls) {
            controls.target.set(cx, cy, 0);
            controls.update();
        }
    }, [camera, controls, size.width, size.height, width, height, outlinesRef]);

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
            setDrag((d) => d && { ...d, rotation: clampRotation(d.rotation + dir * ROTATION_STEP) });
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
    onSelectInstance
}) {
    const { width, height } = board.board;
    const [ghost, setGhost] = useState({ x: 0, y: 0, rotation: 0, visible: false });
    const [drag, setDrag] = useState(null);
    const dragRef = useRef(null);
    const suppressClickRef = useRef(false);
    const rulersRef = useRef(null);
    const outlinesRef = useRef(outlines);

    outlinesRef.current = outlines;
    const cx = width / 2;
    const cy = height / 2;

    const onMoveRef = useRef(onMove);

    dragRef.current = drag;
    onMoveRef.current = onMove;

    const catalogById = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

    const ghostCheck = useMemo(() => {
        if (!selectedComponent || !ghost.visible) return null;
        const points = outlineOf(ghost, getFootprint(selectedComponent.footprint));
        return checkPlacement(points, outlines, width, height);
    }, [selectedComponent, ghost, outlines, width, height]);

    const dragCheck = useMemo(() => {
        if (!drag) return null;
        const component = catalogById.get(drag.componentId);
        if (!component) return null;
        const points = outlineOf(drag, getFootprint(component.footprint));
        const others = outlines.filter((o) => o.instanceId !== drag.instanceId);
        return checkPlacement(points, others, width, height);
    }, [drag, catalogById, outlines, width, height]);

    const highlightedIds = useMemo(() => {
        const ids = new Set([...problemIds, ...(ghostCheck?.conflicts ?? []), ...(dragCheck?.conflicts ?? [])]);
        if (drag && dragCheck) {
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
        if (selectedComponent) return;
        onSelectInstance(placed.instanceId);
        setDrag({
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
        onMoveRef.current(d.instanceId, { x: d.x, y: d.y, rotation: d.rotation });
    }, []);

    const handleBoardClick = () => {
        if (suppressClickRef.current) return;
        onSelectInstance(null);
    };

    return (
        <div className="board-view">
            <Rulers ref={rulersRef} board={{ width, height }} />
            <div className="board-view__stage">
                <Canvas orthographic camera={{ position: [cx, cy, 100], zoom: 6 }}>
                    <color attach="background" args={['#0b0b0b']} />
                    <OrbitControls makeDefault enableRotate={false}
                        minZoom={MIN_ZOOM}
                        maxZoom={MAX_ZOOM}
                    />
                    <FitToBoard width={width} height={height} outlinesRef={outlinesRef} />
                    <ViewReporter rulersRef={rulersRef} />
                    <DragControls drag={drag} setDrag={setDrag} onDrop={handleDrop} />
                    <BoardSurface width={width} height={height} onClick={handleBoardClick} />
                    <GridAndAxes width={width} height={height} />
                    <Dimensions width={width} height={height} />
                    <PlacedLayer
                        placedComponents={placedComponents}
                        components={components}
                        selectedInstanceId={selectedInstanceId}
                        highlightedIds={highlightedIds}
                        drag={drag}
                        draggable={!selectedComponent}
                        onSelectInstance={onSelectInstance}
                        onDragStart={handleDragStart}
                    />
                    {drag && (
                        <mesh position={[cx, cy, 3]} onPointerMove={(e) => handleDragMove(e.point)}>
                            <planeGeometry args={[width * 3, height * 3]} />
                            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                        </mesh>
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
