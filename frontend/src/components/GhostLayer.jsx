import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getFootprint } from '../services/footprints';
import FootprintView from './FootprintView';

const SNAP = 0.5; // mm
const ROT_STEP = 15; // degrees
const ROT_LIMIT = 90;

const snap = (v) => Math.round(v / SNAP) * SNAP;
const noRaycast = () => null; // lambda function that doesn't do anything; made so that ghost catches events

export default function GhostLayer({
    selectedComponent,
    boardWidth,
    boardHeight,
    ghost,
    setGhost,
    onPlace,
    onDeselect,
    color = '#ffffff'
}) {
    const { gl } = useThree();
    const active = !!selectedComponent;

    const footprint = useMemo(
        () => (selectedComponent ? getFootprint(selectedComponent.footprint) : null),
        [selectedComponent]
    );

    const bodyEdges = useMemo(() => {
        if (!footprint) return null;

        return new THREE.EdgesGeometry(
            new THREE.PlaneGeometry(footprint.body.w, footprint.body.h)
        );
    }, [footprint]);

    useEffect(() => {
        if (!active) return;
        const el = gl.domElement;

        const onWheel = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            setGhost((g) => ({
                ...g,
                rotation: Math.max(-ROT_LIMIT, Math.min(ROT_LIMIT, g.rotation + dir * ROT_STEP)),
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
            { }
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
                        bodyOpacity={0.25}
                        edgeColor={color}
                        padOpacity={0.7}
                    />
                </group>
            )}

        </>
    );
}