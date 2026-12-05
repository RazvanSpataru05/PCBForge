import { useMemo } from 'react';
import * as THREE from 'three';

const noRaycast = () => null;
const ROUND_SEGMENTS = 48;

function bodyGeometry(body) {
    if (!body.round) return new THREE.PlaneGeometry(body.w, body.h);

    const geometry = new THREE.CircleGeometry(body.w / 2, ROUND_SEGMENTS);
    if (body.h !== body.w) geometry.scale(1, body.h / body.w, 1);
    return geometry;
}

export default function FootprintView({
    footprint,
    bodyColor = '#ffffff',
    bodyOpacity = 0.25,
    edgeColor = '#ffffff',
    padOpacity = 0.7,
}) {
    const { body: bodyShape, edges } = useMemo(() => {
        const shape = bodyGeometry(footprint.body);
        return { body: shape, edges: new THREE.EdgesGeometry(shape) };
    }, [footprint]);

    return (
        <>
            <mesh geometry={bodyShape} raycast={noRaycast}>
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
