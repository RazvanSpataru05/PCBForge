import { useMemo } from 'react';
import * as THREE from 'three';

const noRaycast = () => null;

export default function FootprintView({
    footprint,
    bodyColor = '#ffffff',
    bodyOpacity = 0.25,
    edgeColor = '#ffffff',
    padOpacity = 0.7,
}) {
    const edges = useMemo(
        () => new THREE.EdgesGeometry(new THREE.PlaneGeometry(footprint.body.w, footprint.body.h),
            [footprint])
    );

    return (
        <>
            <mesh raycast={noRaycast}>
                <planeGeometry args={[footprint.body.w, footprint.body.h]} />
                <meshBasicMaterial color={bodyColor} transparent opacity={bodyOpacity} />
            </mesh>

            <lineSegments geometry={edges} raycast={noRaycast}>
                <lineBasicMaterial color={edgeColor} />

            </lineSegments>

            {footprint.pads.map((p, i) => (
                <mesh key={i} position={[p.x, -p.y, 0.01]} raycast={noRaycast}>
                    {p.shape === 'circle' ? (
                        <circleGeometry args={[p.w / 2, 24]} />
                    ) : (
                        <planeGeometry args={[p.w, p.h]} />
                    )}
                    <meshBasicMaterial color="#d4af37" transparent opacity={padOpacity} />

                </mesh>
            ))}

        </>
    );
}