import { useMemo } from 'react';
import * as THREE from 'three';
import { getFootprint } from '../services/footprints';
import FootprintView from './FootprintView';

const getBounds = (fp, margin = 0.4) => {
    let minX = -fp.body.w / 2, maxX = fp.body.w / 2;
    let minY = -fp.body.h / 2, maxY = fp.body.h / 2;

    for (const p of fp.pads) {
        minX = Math.min(minX, p.x - p.w / 2);
        maxX = Math.max(maxX, p.x + p.w / 2);
        minY = Math.min(minY, p.y - p.h / 2);
        maxY = Math.max(maxY, p.y + p.h / 2);
    }

    return {
        w: maxX - minX + 2 * margin,
        h: maxY - minY + 2 * margin,
        cx: (minX + maxX) / 2,
        cy: -(minY + maxY) / 2,
    };
};

export default function PlacedLyaer({
    placedComponents,
    components,
    selectedInstanceId,
    onSelectInstance
}) {
    const byId = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

    return (
        <>
            {placedComponents.map((p) => {
                const comp = byId.get(p.componentId);
                if (!comp) return null;

                const footprint = getFootprint(comp.footprint);
                const selected = p.instanceId === selectedInstanceId;
                const bounds = getBounds(footprint);

                return (
                    <group
                        key={p.instanceId}
                        position={[p.x, p.y, 0.5]}
                        rotation={[0, 0, -THREE.MathUtils.degToRad(p.rotation)]}
                    >

                        {selected && (
                            <mesh position={[bounds.cx, bounds.cy, -0.02]} raycast={() => null}>
                                <planeGeometry args={[bounds.w, bounds.h]} />
                                <meshBasicMaterial color='#00e9ff' transparent opacity={0.4} depthWrite={false} />
                            </mesh>
                        )
                        }

                        <FootprintView
                            footprint={getFootprint(comp.footprint)}
                            bodyColor='#1c1c1c'
                            bodyOpacity={1}
                            edgeColor='#ffffff'
                            padOpacity={1}
                        />
                        <mesh
                            position={[0, 0, 0.05]}
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectInstance(p.instanceId);
                            }}
                        >
                            <planeGeometry
                                args={[footprint.body.w, footprint.body.h]}
                            />
                            <meshBasicMaterial transparent opacity={0} depthWrite={false} />

                        </mesh>
                    </group >
                );
            })}
        </>
    );
}