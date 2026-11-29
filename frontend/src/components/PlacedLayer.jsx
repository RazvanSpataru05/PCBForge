import { useMemo } from 'react';
import * as THREE from 'three';
import { getFootprint } from '../services/footprints';
import FootprintView from './FootprintView';

export default function PlacedLyaer({ placedComponents, components }) {
    const byId = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

    return (
        <>
            {placedComponents.map((p) => {
                const comp = byId.get(p.componentId);
                if (!comp) return null;

                return (
                    <group
                        key={p.instanceId}
                        position={[p.x, p.y, 0.5]}
                        rotation={[0, 0, -THREE.MathUtils.degToRad(p.rotation)]}
                    >
                        <FootprintView
                            footprint={getFootprint(comp.footprint)}
                            bodyColor='#1c1c1c'
                            bodyOpacity={1}
                            edgeColor="#ffffff"
                            padOpacity={1}
                        />
                    </group>
                );
            })}
        </>
    );
}