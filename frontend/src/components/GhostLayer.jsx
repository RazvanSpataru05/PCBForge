import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getFootprint } from '../services/footprints';
import { ROTATION_STEP, clampRotation, courtyardOf, snapToGrid as snap } from '../editor/placementGeometry';
import FootprintView from './FootprintView';

const VALID_COLOR = '#ffffff';
const INVALID_COLOR = '#ff4d4d';

const noRaycast = () => null;

export default function GhostLayer({
    selectedComponent,
    boardWidth,
    boardHeight,
    ghost,
    setGhost,
    invalid,
    onPlace,
    onDeselect,
}) {
    const { gl } = useThree();
    const active = !!selectedComponent;
    const color = invalid ? INVALID_COLOR : VALID_COLOR;

    const footprint = useMemo(
        () => (selectedComponent ? getFootprint(selectedComponent.footprint) : null),
        [selectedComponent]
    );

    const courtyard = useMemo(() => (footprint ? courtyardOf(footprint) : null), [footprint]);

    const courtyardEdges = useMemo(() => {
        if (!courtyard) return null;
        return new THREE.EdgesGeometry(new THREE.PlaneGeometry(courtyard.w, courtyard.h));
    }, [courtyard]);

    useEffect(() => {
        if (!active) return;
        const el = gl.domElement;

        const onWheel = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            setGhost((g) => ({
                ...g,
                rotation: clampRotation(g.rotation + dir * ROTATION_STEP),
            }));
        };

        el.addEventListener('wheel', onWheel, { passive: false, capture: true });
        return () => el.removeEventListener('wheel', onWheel, { capture: true });
    }, [active, gl, setGhost]);

    useEffect(() => {
        if (!active) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onDeselect();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [active, onDeselect]);

    if (!active) return null;

    const cx = boardWidth / 2;
    const cy = boardHeight / 2;

    return (
        <>
            <mesh
                position={[cx, cy, 2]}
                onPointerMove={(e) =>
                    setGhost((g) => ({ ...g, x: snap(e.point.x), y: snap(e.point.y), visible: true }))
                }
                onPointerLeave={() => setGhost((g) => ({ ...g, visible: false }))}
                onClick={(e) => {
                    e.stopPropagation();
                    onPlace({
                        componentId: selectedComponent.id,
                        x: snap(e.point.x),
                        y: snap(e.point.y),
                        rotation: ghost.rotation,
                    });
                }}
                onContextMenu={(e) => {
                    e.nativeEvent.preventDefault();
                    onDeselect();
                }}
            >
                <planeGeometry args={[boardWidth * 3, boardHeight * 3]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {ghost.visible && (
                <group
                    position={[ghost.x, ghost.y, 1]}
                    rotation={[0, 0, -THREE.MathUtils.degToRad(ghost.rotation)]}
                >
                    <FootprintView
                        footprint={footprint}
                        bodyColor={color}
                        bodyOpacity={invalid ? 0.45 : 0.25}
                        edgeColor={color}
                        padOpacity={0.7}
                    />
                    <lineSegments
                        geometry={courtyardEdges}
                        position={[courtyard.cx, courtyard.cy, 0.02]}
                        raycast={noRaycast}
                    >
                        <lineBasicMaterial color={color} transparent opacity={0.5} />
                    </lineSegments>
                </group>
            )}

        </>
    );
}