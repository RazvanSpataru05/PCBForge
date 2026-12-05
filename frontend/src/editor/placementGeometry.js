import { getFootprint } from '../services/footprints';

export const COURTYARD_MARGIN = 0.25;
export const GRID_STEP = 0.5;
export const ROTATION_STEP = 15;
export const ROTATION_LIMIT = 90;
const EPSILON = 1e-6;

export const snapToGrid = (value) => Math.round(value / GRID_STEP) * GRID_STEP;

export const clampRotation = (rotation) => Math.max(-ROTATION_LIMIT, Math.min(ROTATION_LIMIT, rotation));

export function courtyardOf(footprint, margin = COURTYARD_MARGIN) {
    let minX = -footprint.body.w / 2;
    let maxX = footprint.body.w / 2;
    let minY = -footprint.body.h / 2;
    let maxY = footprint.body.h / 2;

    for (const pad of footprint.pads) {
        const px = pad.x;
        const py = -pad.y;
        minX = Math.min(minX, px - pad.w / 2);
        maxX = Math.max(maxX, px + pad.w / 2);
        minY = Math.min(minY, py - pad.h / 2);
        maxY = Math.max(maxY, py + pad.h / 2);
    }

    return {
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
        w: maxX - minX + 2 * margin,
        h: maxY - minY + 2 * margin,
    };
}

export function outlineOf(placement, footprint) {
    const courtyard = courtyardOf(footprint);
    const angle = -placement.rotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const hw = courtyard.w / 2;
    const hh = courtyard.h / 2;

    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => {
        const lx = courtyard.cx + dx;
        const ly = courtyard.cy + dy;
        return {
            x: placement.x + lx * cos - ly * sin,
            y: placement.y + lx * sin + ly * cos,
        };
    });
}

function boundsOf(points) {
    return {
        minX: Math.min(...points.map((p) => p.x)),
        maxX: Math.max(...points.map((p) => p.x)),
        minY: Math.min(...points.map((p) => p.y)),
        maxY: Math.max(...points.map((p) => p.y)),
    };
}

function boundsOverlap(a, b) {
    return a.minX < b.maxX - EPSILON
        && b.minX < a.maxX - EPSILON
        && a.minY < b.maxY - EPSILON
        && b.minY < a.maxY - EPSILON;
}

function edgeNormals(points) {
    return points.map((p, i) => {
        const next = points[(i + 1) % points.length];
        return { x: -(next.y - p.y), y: next.x - p.x };
    });
}

function project(points, axis) {
    let min = Infinity;
    let max = -Infinity;
    for (const p of points) {
        const d = p.x * axis.x + p.y * axis.y;
        min = Math.min(min, d);
        max = Math.max(max, d);
    }
    return { min, max };
}

export function outlinesOverlap(a, b) {
    for (const axis of [...edgeNormals(a), ...edgeNormals(b)]) {
        const length = Math.hypot(axis.x, axis.y);
        if (length < EPSILON) continue;

        const unit = { x: axis.x / length, y: axis.y / length };
        const pa = project(a, unit);
        const pb = project(b, unit);

        if (pa.max <= pb.min + EPSILON || pb.max <= pa.min + EPSILON) return false;
    }
    return true;
}

export function insideBoard(points, boardWidth, boardHeight) {
    return points.every((p) =>
        p.x >= -EPSILON && p.x <= boardWidth + EPSILON &&
        p.y >= -EPSILON && p.y <= boardHeight + EPSILON
    );
}

export function buildOutlines(placedComponents, catalogById) {
    const outlines = [];

    for (const placed of placedComponents) {
        const component = catalogById.get(placed.componentId);
        if (!component) continue;

        const points = outlineOf(placed, getFootprint(component.footprint));
        outlines.push({ instanceId: placed.instanceId, points, bounds: boundsOf(points) });
    }

    return outlines;
}

export function checkPlacement(points, outlines, boardWidth, boardHeight) {
    const bounds = boundsOf(points);
    const conflicts = outlines
        .filter((o) => boundsOverlap(bounds, o.bounds) && outlinesOverlap(points, o.points))
        .map((o) => o.instanceId);
    const outside = !insideBoard(points, boardWidth, boardHeight);

    return { valid: !outside && conflicts.length === 0, outside, conflicts };
}

export function findPlacementProblems(outlines, boardWidth, boardHeight) {
    const problems = new Set();

    for (let i = 0; i < outlines.length; i++) {
        const a = outlines[i];
        if (!insideBoard(a.points, boardWidth, boardHeight)) problems.add(a.instanceId);

        for (let j = i + 1; j < outlines.length; j++) {
            const b = outlines[j];
            if (boundsOverlap(a.bounds, b.bounds) && outlinesOverlap(a.points, b.points)) {
                problems.add(a.instanceId);
                problems.add(b.instanceId);
            }
        }
    }

    return problems;
}
