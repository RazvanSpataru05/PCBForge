import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const MASK_COLOR = '#0b6b3a';
const EDGE_COLOR = '#e8d44d';
const GRID_COLOR = '#f2f2f2';
const ORIGIN_COLOR = '#2ee6a8';
const CORNER_RADIUS = 1;
const MASK_TILE_MM = 24;
const MINOR_STEP = 1;
const MAJOR_STEP = 10;
const MINOR_MIN_ZOOM = 4;
export const DIMENSION_OFFSET = 6;
const DIMENSION_TICK = 1.2;

const noRaycast = () => null;

let maskTexture = null;

function getMaskTexture() {
    if (maskTexture) return maskTexture;

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size, size);

    let seed = 7;
    const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };

    for (let i = 0; i < size * size; i++) {
        const v = 232 + Math.floor(random() * 23);
        image.data[i * 4] = v;
        image.data[i * 4 + 1] = v;
        image.data[i * 4 + 2] = v;
        image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);

    maskTexture = new THREE.CanvasTexture(canvas);
    maskTexture.wrapS = THREE.RepeatWrapping;
    maskTexture.wrapT = THREE.RepeatWrapping;
    maskTexture.repeat.set(1 / MASK_TILE_MM, 1 / MASK_TILE_MM);
    maskTexture.colorSpace = THREE.SRGBColorSpace;
    return maskTexture;
}

function boardShape(width, height) {
    const r = Math.min(CORNER_RADIUS, width / 4, height / 4);
    const shape = new THREE.Shape();
    shape.moveTo(r, 0);
    shape.lineTo(width - r, 0);
    shape.quadraticCurveTo(width, 0, width, r);
    shape.lineTo(width, height - r);
    shape.quadraticCurveTo(width, height, width - r, height);
    shape.lineTo(r, height);
    shape.quadraticCurveTo(0, height, 0, height - r);
    shape.lineTo(0, r);
    shape.quadraticCurveTo(0, 0, r, 0);
    return shape;
}

export function BoardSurface({ width, height, onClick }) {
    const { surface, outline } = useMemo(() => {
        const shape = boardShape(width, height);
        return {
            surface: new THREE.ShapeGeometry(shape, 8),
            outline: new THREE.BufferGeometry().setFromPoints(shape.getPoints(8)),
        };
    }, [width, height]);

    return (
        <>
            <mesh geometry={surface} onClick={onClick}>
                <meshBasicMaterial color={MASK_COLOR} map={getMaskTexture()} />
            </mesh>
            <lineLoop geometry={outline} position={[0, 0, 0.015]} raycast={noRaycast}>
                <lineBasicMaterial color={EDGE_COLOR} />
            </lineLoop>
        </>
    );
}

function gridPositions(minX, maxX, minY, maxY, step, skipEvery) {
    const points = [];
    const startX = Math.ceil(minX / step) * step;
    const startY = Math.ceil(minY / step) * step;

    for (let x = startX; x <= maxX; x += step) {
        if (skipEvery && Math.abs(x / skipEvery - Math.round(x / skipEvery)) < 1e-6) continue;
        points.push(x, minY, 0, x, maxY, 0);
    }
    for (let y = startY; y <= maxY; y += step) {
        if (skipEvery && Math.abs(y / skipEvery - Math.round(y / skipEvery)) < 1e-6) continue;
        points.push(minX, y, 0, maxX, y, 0);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
}

export function GridAndAxes({ width, height }) {
    const minorRef = useRef(null);

    const { minor, major, axes, origin } = useMemo(() => {
        const pad = Math.ceil((Math.max(width, height) * 1.5) / MAJOR_STEP) * MAJOR_STEP;
        const minX = -pad;
        const maxX = Math.ceil((width + pad) / MAJOR_STEP) * MAJOR_STEP;
        const minY = -pad;
        const maxY = Math.ceil((height + pad) / MAJOR_STEP) * MAJOR_STEP;

        const axisGeometry = new THREE.BufferGeometry();
        axisGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
            minX, 0, 0, maxX, 0, 0,
            0, minY, 0, 0, maxY, 0,
        ], 3));

        const originGeometry = new THREE.BufferGeometry().setFromPoints(
            new THREE.Path().absarc(0, 0, 0.8, 0, Math.PI * 2).getPoints(32)
        );

        return {
            minor: gridPositions(minX, maxX, minY, maxY, MINOR_STEP, MAJOR_STEP),
            major: gridPositions(minX, maxX, minY, maxY, MAJOR_STEP, 0),
            axes: axisGeometry,
            origin: originGeometry,
        };
    }, [width, height]);

    useFrame(({ camera }) => {
        if (minorRef.current) minorRef.current.visible = camera.zoom >= MINOR_MIN_ZOOM;
    });

    return (
        <group position={[0, 0, 0.01]}>
            <lineSegments ref={minorRef} geometry={minor} raycast={noRaycast}>
                <lineBasicMaterial color={GRID_COLOR} transparent opacity={0.05} depthWrite={false} />
            </lineSegments>
            <lineSegments geometry={major} raycast={noRaycast}>
                <lineBasicMaterial color={GRID_COLOR} transparent opacity={0.12} depthWrite={false} />
            </lineSegments>
            <lineSegments geometry={axes} position={[0, 0, 0.002]} raycast={noRaycast}>
                <lineBasicMaterial color={GRID_COLOR} transparent opacity={0.4} depthWrite={false} />
            </lineSegments>
            <lineLoop geometry={origin} position={[0, 0, 0.004]} raycast={noRaycast}>
                <lineBasicMaterial color={ORIGIN_COLOR} />
            </lineLoop>
        </group>
    );
}

export function Dimensions({ width, height }) {
    const geometry = useMemo(() => {
        const o = DIMENSION_OFFSET;
        const t = DIMENSION_TICK;
        const points = [
            0, -1, 0, 0, -o - 1, 0,
            width, -1, 0, width, -o - 1, 0,
            0, -o, 0, width, -o, 0,
            -t / 2, -o - t / 2, 0, t / 2, -o + t / 2, 0,
            width - t / 2, -o - t / 2, 0, width + t / 2, -o + t / 2, 0,

            -1, 0, 0, -o - 1, 0, 0,
            -1, height, 0, -o - 1, height, 0,
            -o, 0, 0, -o, height, 0,
            -o - t / 2, -t / 2, 0, -o + t / 2, t / 2, 0,
            -o - t / 2, height - t / 2, 0, -o + t / 2, height + t / 2, 0,
        ];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        return g;
    }, [width, height]);

    return (
        <group position={[0, 0, 0.02]}>
            <lineSegments geometry={geometry} raycast={noRaycast}>
                <lineBasicMaterial color={GRID_COLOR} transparent opacity={0.45} depthWrite={false} />
            </lineSegments>
        </group>
    );
}
