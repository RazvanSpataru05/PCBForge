import { describe, expect, it } from 'vitest';
import {
    anchorNode,
    buildPadMap,
    detachAnchors,
    findInnerLayerItems,
    findRoutingProblems,
    hitAnchor,
    pathLength,
    resolveTraces,
    route45,
    simplifyPath,
    textFits,
} from './routingGeometry';

const catalog = new Map([[1, { id: 1, footprint: '0805' }]]);
const p = (x, y) => ({ x, y });

const trace = (id, points, extra = {}) => ({
    id,
    layer: 'top',
    width: 0.25,
    points,
    start: null,
    end: null,
    ...extra,
});

const via = (id, x, y, from = 'top', to = 'bottom') => ({ id, x, y, from, to, diameter: 0.6, drill: 0.3 });

const text = (id, x, y, extra = {}) => ({ id, content: 'R1', x, y, size: 1, rotation: 0, side: 'top', ...extra });

const board = (overrides = {}) => ({
    padMap: new Map(),
    traces: [],
    vias: [],
    texts: [],
    layerCount: 2,
    width: 50,
    height: 40,
    ...overrides,
});

describe('route45', () => {
    it('goes straight when the target is on the same line', () => {
        expect(route45(p(0, 0), p(5, 0))).toEqual([p(5, 0)]);
        expect(route45(p(0, 0), p(3, 3))).toEqual([p(3, 3)]);
    });

    it('uses one 45 degree bend, straight part first by default', () => {
        expect(route45(p(0, 0), p(5, 2))).toEqual([p(3, 0), p(5, 2)]);
    });

    it('can put the diagonal part first', () => {
        expect(route45(p(0, 0), p(5, 2), true)).toEqual([p(2, 2), p(5, 2)]);
    });

    it('only produces horizontal, vertical or 45 degree segments', () => {
        const from = p(1, 1);
        const points = [from, ...route45(from, p(-4, 9))];
        for (let i = 1; i < points.length; i++) {
            const dx = Math.abs(points[i].x - points[i - 1].x);
            const dy = Math.abs(points[i].y - points[i - 1].y);
            expect(dx === 0 || dy === 0 || Math.abs(dx - dy) < 1e-9).toBe(true);
        }
    });
});

describe('simplifyPath', () => {
    it('removes repeated points and points in the middle of a straight line', () => {
        expect(simplifyPath([p(0, 0), p(0, 0), p(1, 0), p(2, 0), p(2, 2)])).toEqual([p(0, 0), p(2, 0), p(2, 2)]);
    });

    it('keeps a point where the path turns back on itself', () => {
        expect(simplifyPath([p(0, 0), p(2, 0), p(1, 0)])).toEqual([p(0, 0), p(2, 0), p(1, 0)]);
    });
});

describe('pathLength', () => {
    it('adds up all segments', () => {
        expect(pathLength([p(0, 0), p(3, 0), p(3, 4)])).toBeCloseTo(7);
        expect(pathLength([p(0, 0), p(3, 4)])).toBeCloseTo(5);
        expect(pathLength([p(1, 1)])).toBe(0);
    });
});

describe('anchorNode', () => {
    it('names pads, vias and traces differently', () => {
        expect(anchorNode({ type: 'pad', part: 'r1', pad: 0 })).toBe('pad:r1:0');
        expect(anchorNode({ type: 'via', id: 'v1' })).toBe('via:v1');
        expect(anchorNode({ type: 'trace', id: 't1' })).toBe('trace:t1');
        expect(anchorNode(null)).toBeNull();
    });
});

describe('buildPadMap', () => {
    it('places surface pads on the top layer only and turns them with the part', () => {
        const flat = buildPadMap([{ instanceId: 'r1', componentId: 1, x: 10, y: 10, rotation: 0 }], catalog);
        const turned = buildPadMap([{ instanceId: 'r1', componentId: 1, x: 10, y: 10, rotation: 90 }], catalog);

        expect([...flat.keys()]).toEqual(['r1:0', 'r1:1']);
        expect(flat.get('r1:0').layers).toEqual(['top']);
        expect(flat.get('r1:0').x).toBeCloseTo(9.05);
        expect(turned.get('r1:0').x).toBeCloseTo(10);
        expect(Math.abs(turned.get('r1:0').y - 10)).toBeCloseTo(0.95);
    });
});

describe('resolveTraces', () => {
    it('moves a trace end when the part it is attached to moves', () => {
        const padMap = buildPadMap([{ instanceId: 'r1', componentId: 1, x: 20, y: 10, rotation: 0 }], catalog);
        const t = trace('t1', [p(0, 0), p(5, 5)], { end: { type: 'pad', part: 'r1', pad: 1 } });

        const [moved] = resolveTraces([t], padMap, []);

        expect(moved.points[0]).toEqual(p(0, 0));
        expect(moved.points[1].x).toBeCloseTo(20.95);
        expect(moved.points[1].y).toBeCloseTo(10);
    });

    it('returns the same object when nothing moved, so React can skip a redraw', () => {
        const t = trace('t1', [p(1, 1), p(4, 4)], { start: { type: 'via', id: 'v1' } });

        expect(resolveTraces([t], new Map(), [via('v1', 1, 1)])[0]).toBe(t);
    });
});

describe('findRoutingProblems', () => {
    it('reports two traces of different nets that are closer than the clearance', () => {
        const traces = [trace('a', [p(5, 5), p(20, 5)]), trace('b', [p(5, 5.3), p(20, 5.3)])];

        const { problems } = findRoutingProblems(board({ traces }));

        expect([...problems].sort()).toEqual(['trace:a', 'trace:b']);
    });

    it('accepts the same two traces when they are far enough apart', () => {
        const traces = [trace('a', [p(5, 5), p(20, 5)]), trace('b', [p(5, 6), p(20, 6)])];

        expect(findRoutingProblems(board({ traces })).problems.size).toBe(0);
    });

    it('accepts close traces on different layers', () => {
        const traces = [trace('a', [p(5, 5), p(20, 5)]), trace('b', [p(5, 5.3), p(20, 5.3)], { layer: 'bottom' })];

        expect(findRoutingProblems(board({ traces })).problems.size).toBe(0);
    });

    it('accepts touching traces that belong to the same net', () => {
        const traces = [
            trace('a', [p(5, 5), p(20, 5)], { end: { type: 'via', id: 'v1' } }),
            trace('b', [p(20, 5), p(20, 15)], { start: { type: 'via', id: 'v1' } }),
        ];

        expect(findRoutingProblems(board({ traces, vias: [via('v1', 20, 5)] })).problems.size).toBe(0);
    });

    it('reports a trace that leaves the board', () => {
        const { problems } = findRoutingProblems(board({ traces: [trace('a', [p(45, 5), p(55, 5)])] }));

        expect(problems.has('trace:a')).toBe(true);
    });

    it('reports inner-layer traces and vias on a 2-layer board but not on a 4-layer one', () => {
        const items = { traces: [trace('a', [p(5, 5), p(10, 5)], { layer: 'in1' })], vias: [via('v1', 30, 30, 'top', 'in1')] };

        expect([...findRoutingProblems(board(items)).problems].sort()).toEqual(['trace:a', 'via:v1']);
        expect(findRoutingProblems(board({ ...items, layerCount: 4 })).problems.size).toBe(0);
    });

    it('reports a trace that runs over a pad of another net', () => {
        const padMap = buildPadMap([{ instanceId: 'r1', componentId: 1, x: 20, y: 10, rotation: 0 }], catalog);

        const { problems } = findRoutingProblems(board({ padMap, traces: [trace('a', [p(15, 10), p(25, 10)])] }));

        expect(problems.has('trace:a')).toBe(true);
    });
});

describe('textFits', () => {
    it('accepts text inside the board on free space', () => {
        expect(textFits(text('x1', 10, 10), [], 50, 40)).toBe(true);
    });

    it('rejects text that sticks out of the board', () => {
        expect(textFits(text('x1', 0.2, 10), [], 50, 40)).toBe(false);
    });

    it('rejects two texts on top of each other on the same side, but not on opposite sides', () => {
        const other = text('x2', 10.3, 10);

        expect(textFits(text('x1', 10, 10), [], 50, 40, [other])).toBe(false);
        expect(textFits(text('x1', 10, 10), [], 50, 40, [{ ...other, side: 'bottom' }])).toBe(true);
    });

    it('rejects text printed over a via', () => {
        const { items } = findRoutingProblems(board({ vias: [via('v1', 10, 10)] }));

        expect(textFits(text('x1', 10, 10), items, 50, 40)).toBe(false);
    });
});

describe('hitAnchor', () => {
    it('finds a via under the cursor before anything else', () => {
        const hit = hitAnchor(p(10.1, 10), 'top', new Map(), [], [via('v1', 10, 10)]);

        expect(hit).toEqual({ anchor: { type: 'via', id: 'v1' }, point: p(10, 10) });
    });

    it('ignores a blind via on a layer it does not reach', () => {
        expect(hitAnchor(p(10, 10), 'bottom', new Map(), [], [via('v1', 10, 10, 'top', 'in1')])).toBeNull();
    });

    it('finds a pad and reports its center', () => {
        const padMap = buildPadMap([{ instanceId: 'r1', componentId: 1, x: 20, y: 10, rotation: 0 }], catalog);

        const hit = hitAnchor(p(19.1, 10.2), 'top', padMap, [], []);

        expect(hit.anchor).toEqual({ type: 'pad', part: 'r1', pad: 0 });
    });

    it('finds the middle of a trace and snaps the point onto it', () => {
        const hit = hitAnchor(p(12.1, 5.05), 'top', new Map(), [trace('t1', [p(5, 5), p(20, 5)])], []);

        expect(hit.anchor).toEqual({ type: 'trace', id: 't1' });
        expect(hit.point).toEqual(p(12, 5));
    });

    it('returns null on empty space', () => {
        expect(hitAnchor(p(30, 30), 'top', new Map(), [], [])).toBeNull();
    });
});

describe('detachAnchors and findInnerLayerItems', () => {
    it('frees only the trace ends attached to the removed item', () => {
        const a = trace('a', [p(0, 0), p(1, 0)], { start: { type: 'via', id: 'v1' }, end: { type: 'via', id: 'v2' } });
        const b = trace('b', [p(0, 0), p(1, 0)]);

        const [na, nb] = detachAnchors([a, b], (anchor) => anchor.id === 'v1');

        expect(na.start).toBeNull();
        expect(na.end).toEqual({ type: 'via', id: 'v2' });
        expect(nb).toBe(b);
    });

    it('lists what must go when a 4-layer board is switched to 2 layers', () => {
        const traces = [
            trace('inner', [p(0, 0), p(1, 0)], { layer: 'in2' }),
            trace('linked', [p(0, 0), p(1, 0)], { end: { type: 'via', id: 'blind' } }),
            trace('safe', [p(0, 0), p(1, 0)], { end: { type: 'via', id: 'through' } }),
        ];
        const vias = [via('blind', 1, 0, 'top', 'in1'), via('through', 5, 5)];

        const result = findInnerLayerItems(traces, vias);

        expect([...result.viaIds]).toEqual(['blind']);
        expect([...result.innerTraceIds]).toEqual(['inner']);
        expect([...result.linkedTraceIds]).toEqual(['linked']);
    });
});
