import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { layerById } from './layers';

const MASK_COLOR = new THREE.Color('#0b6b3a');
const ORDER = ['bottom', 'in2', 'in1', 'top'];

export function layerZ(layer, activeLayer) {
    if (layer === activeLayer) return 0.66;
    return 0.6 + ORDER.indexOf(layer) * 0.01;
}

export function layerColor(layer, active) {
    const base = new THREE.Color(layerById(layer).color);
    return active ? base : base.lerp(MASK_COLOR, 0.6);
}

export function traceGeometry(points, width) {
    const r = width / 2;
    const parts = points.map((p) => new THREE.CircleGeometry(r, 20).translate(p.x, p.y, 0));

    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        if (length < 1e-6) continue;
        parts.push(
            new THREE.PlaneGeometry(length, width)
                .rotateZ(Math.atan2(b.y - a.y, b.x - a.x))
                .translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0)
        );
    }

    const merged = mergeGeometries(parts);
    parts.forEach((g) => g.dispose());
    return merged;
}
