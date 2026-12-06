import { useMemo } from 'react';
import * as THREE from 'three';
import { getFootprint } from '../services/footprints';
import { courtyardOf } from '../editor/placementGeometry';
import { assignDesignators } from '../editor/designators';
import PartArt, { SilkLabel } from './PartArt';

const SELECTED_COLOR = '#2ee6a8';
const CONFLICT_COLOR = '#ff4d4d';
const ART_Z = 0.3;
const noRaycast = () => null;

const labelHeight = (courtyard) => Math.max(0.8, Math.min(2.2, Math.min(courtyard.w, courtyard.h) * 0.22));

export default function PlacedLayer({
    placedComponents,
    components,
    selectedInstanceId,
    highlightedIds,
    drag,
    draggable,
    dimmed = false,
    onSelectInstance,
    onDragStart
}) {
    const byId = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);
    const designators = useMemo(() => assignDesignators(placedComponents, byId), [placedComponents, byId]);

    return (
        <>
            {placedComponents.map((p) => {
                const comp = byId.get(p.componentId);
                if (!comp) return null;

                const dragging = drag?.instanceId === p.instanceId;
                const pose = dragging ? drag : p;
                const footprint = getFootprint(comp.footprint);
                const courtyard = courtyardOf(footprint);
                const selected = p.instanceId === selectedInstanceId;
                const conflicting = highlightedIds.has(p.instanceId);
                const overlayColor = conflicting ? CONFLICT_COLOR : SELECTED_COLOR;
                const designator = designators.get(p.instanceId);
                const textHeight = labelHeight(courtyard);

                return (
                    <group
                        key={p.instanceId}
                        position={[pose.x, pose.y, dragging ? 1 : 0.5]}
                        rotation={[0, 0, -THREE.MathUtils.degToRad(pose.rotation)]}
                    >
                        {(selected || conflicting) && (
                            <mesh position={[courtyard.cx, courtyard.cy, ART_Z + 0.06]} raycast={noRaycast}>
                                <planeGeometry args={[courtyard.w, courtyard.h]} />
                                <meshBasicMaterial
                                    color={overlayColor}
                                    transparent
                                    opacity={selected && !conflicting ? 0.3 : 0.4}
                                    depthWrite={false}
                                />
                            </mesh>
                        )}

                        <group position={[0, 0, ART_Z]}>
                            <PartArt component={comp} footprint={footprint} dimmed={dimmed} />
                            {designator && (
                                <SilkLabel
                                    text={designator}
                                    x={courtyard.cx}
                                    y={courtyard.cy + courtyard.h / 2 + textHeight * 0.7}
                                    height={textHeight}
                                    opacity={dimmed ? 0.5 : 1}
                                />
                            )}
                        </group>
                        <mesh
                            position={[courtyard.cx, courtyard.cy, 0.05]}
                            onPointerDown={(e) => {
                                if (!draggable || e.button !== 0) return;
                                e.stopPropagation();
                                onDragStart(p, e.point);
                            }}
                            onPointerOver={(e) => {
                                if (draggable && !drag) e.nativeEvent.target.style.cursor = 'grab';
                            }}
                            onPointerOut={(e) => {
                                if (!drag) e.nativeEvent.target.style.cursor = '';
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectInstance(p.instanceId);
                            }}
                        >
                            <planeGeometry args={[courtyard.w, courtyard.h]} />
                            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                        </mesh>
                    </group>
                );
            })}
        </>
    );
}
