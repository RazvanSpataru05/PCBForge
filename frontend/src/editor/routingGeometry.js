import { getFootprint } from '../services/footprints';
import { CLEARANCE, isInnerLayer, layerSpan, textBoxSize } from './layers';
import { outlinesOverlap, snapToGrid } from './placementGeometry';

const EPSILON = 1e-6;
const ALL_COPPER = ['top', 'in1', 'in2', 'bottom'];

const samePoint = (a, b) => Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) < EPSILON;

function rotatePoint(x, y, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: x * cos - y * sin, y: x * sin + y * cos };
}

export function padsOfPart(placed, footprint) {
    const angle = -placed.rotation * Math.PI / 180;

    return footprint.pads.map((pad, index) => {
        const lx = pad.x;
        const ly = -pad.y;
        const center = rotatePoint(lx, ly, angle);
        const x = placed.x + center.x;
        const y = placed.y + center.y;
        const layers = pad.drill ? ALL_COPPER : ['top'];

        if (pad.shape === 'circle') {
            return { index, x, y, core: [{ x, y }], r: pad.w / 2, layers };
        }

        const hw = pad.w / 2;
        const hh = pad.h / 2;
        const core = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => {
            const p = rotatePoint(lx + dx, ly + dy, angle);
            return { x: placed.x + p.x, y: placed.y + p.y };
        });
        return { index, x, y, core, r: 0, layers };
    });
}

export function buildPadMap(placedComponents, catalogById) {
    const map = new Map();
    for (const placed of placedComponents) {
        const component = catalogById.get(placed.componentId);
        if (!component) continue;
        for (const pad of padsOfPart(placed, getFootprint(component.footprint))) {
            map.set(`${placed.instanceId}:${pad.index}`, { ...pad, part: placed.instanceId });
        }
    }
    return map;
}

export function anchorNode(anchor) {
    if (!anchor) return null;
    if (anchor.type === 'pad') return `pad:${anchor.part}:${anchor.pad}`;
    return `${anchor.type}:${anchor.id}`;
}

function anchorPosition(anchor, padMap, viasById) {
    if (!anchor) return null;
    if (anchor.type === 'pad') {
        const pad = padMap.get(`${anchor.part}:${anchor.pad}`);
        return pad ? { x: pad.x, y: pad.y } : null;
    }
    if (anchor.type === 'via') {
        const via = viasById.get(anchor.id);
        return via ? { x: via.x, y: via.y } : null;
    }
    return null;
}

export function resolveTraces(traces, padMap, vias) {
    const viasById = new Map(vias.map((v) => [v.id, v]));

    return traces.map((trace) => {
        const start = anchorPosition(trace.start, padMap, viasById);
        const end = anchorPosition(trace.end, padMap, viasById);
        const last = trace.points.length - 1;
        const startMoved = start && !samePoint(start, trace.points[0]);
        const endMoved = end && !samePoint(end, trace.points[last]);
        if (!startMoved && !endMoved) return trace;

        const points = trace.points.slice();
        if (startMoved) points[0] = start;
        if (endMoved) points[last] = end;
        return { ...trace, points };
    });
}

export function route45(from, to, diagonalFirst = false) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);

    if (adx < EPSILON || ady < EPSILON || Math.abs(adx - ady) < EPSILON) return [to];

    let corner;
    if (diagonalFirst) {
        const d = Math.min(adx, ady);
        corner = { x: from.x + sx * d, y: from.y + sy * d };
    } else if (adx > ady) {
        corner = { x: from.x + sx * (adx - ady), y: from.y };
    } else {
        corner = { x: from.x, y: from.y + sy * (ady - adx) };
    }
    return [corner, to];
}

export function simplifyPath(points) {
    const result = [];
    for (const p of points) {
        if (result.length && samePoint(result[result.length - 1], p)) continue;
        result.push(p);
        while (result.length >= 3) {
            const a = result[result.length - 3];
            const b = result[result.length - 2];
            const c = result[result.length - 1];
            const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
            const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
            if (Math.abs(cross) > EPSILON || dot < 0) break;
            result.splice(result.length - 2, 1);
        }
    }
    return result;
}

export function pathLength(points) {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
        total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return total;
}

function pointSegmentDistance(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < EPSILON) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

function segmentsIntersect(a, b, c, d) {
    const d1 = cross(c, d, a);
    const d2 = cross(c, d, b);
    const d3 = cross(a, b, c);
    const d4 = cross(a, b, d);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function segmentDistance(a, b, c, d) {
    if (segmentsIntersect(a, b, c, d)) return 0;
    return Math.min(
        pointSegmentDistance(a, c, d),
        pointSegmentDistance(b, c, d),
        pointSegmentDistance(c, a, b),
        pointSegmentDistance(d, a, b)
    );
}

function pointInConvex(p, polygon) {
    let sign = 0;
    for (let i = 0; i < polygon.length; i++) {
        const c = cross(polygon[i], polygon[(i + 1) % polygon.length], p);
        if (Math.abs(c) < EPSILON) continue;
        const s = Math.sign(c);
        if (sign === 0) sign = s;
        else if (s !== sign) return false;
    }
    return true;
}

function edgesOf(core) {
    if (core.length === 1) return [[core[0], core[0]]];
    if (core.length === 2) return [[core[0], core[1]]];
    return core.map((p, i) => [p, core[(i + 1) % core.length]]);
}

export function coreDistance(a, b) {
    if (a.length >= 3 && b.some((p) => pointInConvex(p, a))) return 0;
    if (b.length >= 3 && a.some((p) => pointInConvex(p, b))) return 0;

    let min = Infinity;
    for (const [p, q] of edgesOf(a)) {
        for (const [r, s] of edgesOf(b)) {
            min = Math.min(min, segmentDistance(p, q, r, s));
            if (min === 0) return 0;
        }
    }
    return min;
}

function boundsOf(core, r) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of core) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
    }
    return { minX: minX - r, minY: minY - r, maxX: maxX + r, maxY: maxY + r };
}

const boundsNear = (a, b, gap) =>
    a.minX < b.maxX + gap && b.minX < a.maxX + gap && a.minY < b.maxY + gap && b.minY < a.maxY + gap;

const shareLayer = (a, b) => a.layers.some((l) => b.layers.includes(l));

function item(node, owner, core, r, layers) {
    return { node, owner, core, r, layers, bounds: boundsOf(core, r) };
}

export function traceItems(trace) {
    const r = trace.width / 2;
    const node = `trace:${trace.id}`;
    if (trace.points.length === 1) return [item(node, node, [trace.points[0]], r, [trace.layer])];
    const items = [];
    for (let i = 1; i < trace.points.length; i++) {
        items.push(item(node, node, [trace.points[i - 1], trace.points[i]], r, [trace.layer]));
    }
    return items;
}

export function viaItem(via) {
    const node = `via:${via.id}`;
    return item(node, node, [{ x: via.x, y: via.y }], via.diameter / 2, layerSpan(via.from, via.to));
}

export function buildCopperItems(padMap, traces, vias) {
    const items = [];
    for (const [key, pad] of padMap) items.push(item(`pad:${key}`, null, pad.core, pad.r, pad.layers));
    for (const trace of traces) items.push(...traceItems(trace));
    for (const via of vias) items.push(viaItem(via));
    return items;
}

export function buildNets(traces) {
    const parent = new Map();
    const find = (x) => {
        if (!parent.has(x)) parent.set(x, x);
        let root = x;
        while (parent.get(root) !== root) root = parent.get(root);
        let node = x;
        while (parent.get(node) !== root) {
            const next = parent.get(node);
            parent.set(node, root);
            node = next;
        }
        return root;
    };
    const union = (a, b) => {
        if (!a || !b) return;
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parent.set(ra, rb);
    };

    for (const trace of traces) {
        const node = `trace:${trace.id}`;
        find(node);
        union(node, anchorNode(trace.start));
        union(node, anchorNode(trace.end));
    }
    return find;
}

export function textOutline(text) {
    const { w, h } = textBoxSize(text);
    const angle = -text.rotation * Math.PI / 180;
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([dx, dy]) => {
        const p = rotatePoint(dx, dy, angle);
        return { x: text.x + p.x, y: text.y + p.y };
    });
}

function insideBoard(core, r, width, height) {
    return core.every((p) =>
        p.x - r >= -EPSILON && p.x + r <= width + EPSILON &&
        p.y - r >= -EPSILON && p.y + r <= height + EPSILON
    );
}

export function findClearanceConflicts(candidates, items, netOf, allowedNets) {
    const conflicts = new Set();
    for (const c of candidates) {
        for (const other of items) {
            if (!shareLayer(c, other)) continue;
            if (allowedNets.has(netOf(other.node))) continue;
            if (!boundsNear(c.bounds, other.bounds, CLEARANCE)) continue;
            if (coreDistance(c.core, other.core) - c.r - other.r < CLEARANCE - EPSILON) {
                conflicts.add(other.owner ?? other.node);
            }
        }
    }
    return conflicts;
}

export function candidatesInside(candidates, width, height) {
    return candidates.every((c) => insideBoard(c.core, c.r, width, height));
}

export function makeCandidates(points, width, layer) {
    return traceItems({ id: 'preview', points, width, layer });
}

export function findRoutingProblems({ padMap, traces, vias, texts, layerCount, width, height }) {
    const problems = new Set();
    const netOf = buildNets(traces);
    const items = buildCopperItems(padMap, traces, vias);

    for (const trace of traces) {
        if (layerCount !== 4 && isInnerLayer(trace.layer)) problems.add(`trace:${trace.id}`);
    }
    for (const via of vias) {
        if (layerCount !== 4 && (isInnerLayer(via.from) || isInnerLayer(via.to))) problems.add(`via:${via.id}`);
    }

    for (const it of items) {
        if (it.owner && !insideBoard(it.core, it.r, width, height)) problems.add(it.owner);
    }

    for (let i = 0; i < items.length; i++) {
        const a = items[i];
        for (let j = i + 1; j < items.length; j++) {
            const b = items[j];
            if (!a.owner && !b.owner) continue;
            if (a.node === b.node) continue;
            if (!shareLayer(a, b)) continue;
            if (!boundsNear(a.bounds, b.bounds, CLEARANCE)) continue;
            if (netOf(a.node) === netOf(b.node)) continue;
            if (coreDistance(a.core, b.core) - a.r - b.r < CLEARANCE - EPSILON) {
                if (a.owner) problems.add(a.owner);
                if (b.owner) problems.add(b.owner);
            }
        }
    }

    for (const text of texts) {
        if (!textFits(text, items, width, height, texts)) problems.add(`text:${text.id}`);
    }

    return { problems, netOf, items };
}

export function textFits(text, items, width, height, texts = []) {
    const outline = textOutline(text);
    if (!insideBoard(outline, 0, width, height)) return false;

    for (const other of texts) {
        if (other.id === text.id || other.side !== text.side) continue;
        if (outlinesOverlap(outline, textOutline(other))) return false;
    }

    const bounds = boundsOf(outline, 0);
    for (const it of items) {
        if (it.node.startsWith('trace:')) continue;
        if (!it.layers.includes(text.side)) continue;
        if (!boundsNear(bounds, it.bounds, 0)) continue;
        if (coreDistance(outline, it.core) - it.r < EPSILON) return false;
    }
    return true;
}

export function hitAnchor(point, layer, padMap, traces, vias, tolerance = 0) {
    for (const via of vias) {
        if (!layerSpan(via.from, via.to).includes(layer)) continue;
        if (Math.hypot(point.x - via.x, point.y - via.y) <= via.diameter / 2 + tolerance) {
            return { anchor: { type: 'via', id: via.id }, point: { x: via.x, y: via.y } };
        }
    }

    for (const [key, pad] of padMap) {
        if (!pad.layers.includes(layer)) continue;
        const inside = pad.core.length >= 3
            ? pointInConvex(point, pad.core)
            : Math.hypot(point.x - pad.x, point.y - pad.y) <= pad.r + tolerance;
        if (inside) {
            const [part, index] = [pad.part, Number(key.slice(key.lastIndexOf(':') + 1))];
            return { anchor: { type: 'pad', part, pad: index }, point: { x: pad.x, y: pad.y } };
        }
    }

    for (const trace of traces) {
        if (trace.layer !== layer) continue;
        for (const end of [trace.points[0], trace.points[trace.points.length - 1]]) {
            if (Math.hypot(point.x - end.x, point.y - end.y) <= trace.width / 2 + tolerance) {
                return { anchor: { type: 'trace', id: trace.id }, point: end };
            }
        }
        for (let i = 1; i < trace.points.length; i++) {
            const a = trace.points[i - 1];
            const b = trace.points[i];
            if (pointSegmentDistance(point, a, b) <= trace.width / 2 + tolerance) {
                return { anchor: { type: 'trace', id: trace.id }, point: snapOntoSegment(point, a, b) };
            }
        }
    }

    return null;
}

function snapOntoSegment(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < EPSILON) return a;
    const grid = { x: snapToGrid(point.x), y: snapToGrid(point.y) };
    const t = Math.max(0, Math.min(1, ((grid.x - a.x) * dx + (grid.y - a.y) * dy) / lengthSq));
    return { x: a.x + t * dx, y: a.y + t * dy };
}

export function danglingEndAt(point, traces, layers) {
    for (const trace of traces) {
        if (!layers.includes(trace.layer)) continue;
        const last = trace.points.length - 1;
        if (!trace.end && Math.hypot(point.x - trace.points[last].x, point.y - trace.points[last].y) <= trace.width) {
            return { traceId: trace.id, end: 'end', point: trace.points[last] };
        }
        if (!trace.start && Math.hypot(point.x - trace.points[0].x, point.y - trace.points[0].y) <= trace.width) {
            return { traceId: trace.id, end: 'start', point: trace.points[0] };
        }
    }
    return null;
}

export function detachAnchors(traces, matches) {
    return traces.map((trace) => {
        const start = trace.start && matches(trace.start) ? null : trace.start;
        const end = trace.end && matches(trace.end) ? null : trace.end;
        return start === trace.start && end === trace.end ? trace : { ...trace, start, end };
    });
}

export function findInnerLayerItems(traces, vias) {
    const viaIds = new Set(vias.filter((v) => isInnerLayer(v.from) || isInnerLayer(v.to)).map((v) => v.id));
    const endsInRemovedVia = (anchor) => anchor?.type === 'via' && viaIds.has(anchor.id);

    const innerTraceIds = new Set();
    const linkedTraceIds = new Set();
    for (const trace of traces) {
        if (isInnerLayer(trace.layer)) innerTraceIds.add(trace.id);
        else if (endsInRemovedVia(trace.start) || endsInRemovedVia(trace.end)) linkedTraceIds.add(trace.id);
    }

    return { viaIds, innerTraceIds, linkedTraceIds };
}
