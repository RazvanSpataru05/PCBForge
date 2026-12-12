import { describe, expect, it, vi } from 'vitest';
import {
    buildOutlines,
    checkPlacement,
    clampRotation,
    courtyardOf,
    findPlacementProblems,
    insideBoard,
    outlineOf,
    outlinesOverlap,
    snapToGrid,
} from './placementGeometry';
import { getFootprint } from '../services/footprints';

const square = (x, y, size) => [
    { x, y },
    { x: x + size, y },
    { x: x + size, y: y + size },
    { x, y: y + size },
];

const catalog = new Map([
    [1, { id: 1, footprint: '0805' }],
    [2, { id: 2, footprint: 'DIP-8' }],
]);

describe('snapToGrid', () => {
    it.each([
        [0.2, 0],
        [0.26, 0.5],
        [1.74, 1.5],
        [-0.3, -0.5],
        [10, 10],
    ])('snaps %f mm to %f mm', (value, expected) => {
        expect(snapToGrid(value)).toBeCloseTo(expected);
    });
});

describe('clampRotation', () => {
    it.each([
        [0, 0],
        [45, 45],
        [135, 90],
        [-200, -90],
    ])('limits %d degrees to %d', (value, expected) => {
        expect(clampRotation(value)).toBe(expected);
    });
});

describe('courtyardOf', () => {
    it('covers the pads that stick out of the body plus a margin', () => {
        const courtyard = courtyardOf(getFootprint('0805'));

        expect(courtyard.w).toBeCloseTo(1.9 + 1.0 + 0.5);
        expect(courtyard.h).toBeCloseTo(1.45 + 0.5);
        expect(courtyard.cx).toBeCloseTo(0);
    });
});

describe('outlineOf', () => {
    it('places the outline around the part position', () => {
        const points = outlineOf({ x: 20, y: 10, rotation: 0 }, getFootprint('0805'));
        const xs = points.map((p) => p.x);

        expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(40);
    });

    it('swaps width and height when the part is turned 90 degrees', () => {
        const flat = outlineOf({ x: 0, y: 0, rotation: 0 }, getFootprint('0805'));
        const turned = outlineOf({ x: 0, y: 0, rotation: 90 }, getFootprint('0805'));
        const width = (pts) => Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
        const height = (pts) => Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));

        expect(width(turned)).toBeCloseTo(height(flat));
        expect(height(turned)).toBeCloseTo(width(flat));
    });
});

describe('outlinesOverlap', () => {
    it('detects two squares that overlap', () => {
        expect(outlinesOverlap(square(0, 0, 4), square(2, 2, 4))).toBe(true);
    });

    it('does not report squares that only touch at an edge', () => {
        expect(outlinesOverlap(square(0, 0, 4), square(4, 0, 4))).toBe(false);
    });

    it('does not report a rotated square that sits in the corner gap', () => {
        const diamond = [
            { x: 6, y: 4.5 },
            { x: 7.5, y: 6 },
            { x: 6, y: 7.5 },
            { x: 4.5, y: 6 },
        ];

        expect(outlinesOverlap(square(0, 0, 5), diamond)).toBe(false);
    });

    it('detects a small part fully inside a large one', () => {
        expect(outlinesOverlap(square(0, 0, 10), square(4, 4, 1))).toBe(true);
    });
});

describe('insideBoard', () => {
    it('accepts an outline that touches the board edge', () => {
        expect(insideBoard(square(0, 0, 10), 10, 10)).toBe(true);
    });

    it('rejects an outline that crosses the board edge', () => {
        expect(insideBoard(square(8, 8, 3), 10, 10)).toBe(false);
    });
});

describe('placement checks', () => {
    const placed = [
        { instanceId: 'a', componentId: 1, x: 10, y: 10, rotation: 0 },
        { instanceId: 'b', componentId: 1, x: 10.5, y: 10, rotation: 0 },
        { instanceId: 'c', componentId: 2, x: 30, y: 20, rotation: 0 },
        { instanceId: 'd', componentId: 1, x: 0.2, y: 20, rotation: 0 },
    ];

    it('skips parts whose component is not in the catalog', () => {
        const outlines = buildOutlines([...placed, { instanceId: 'x', componentId: 99, x: 5, y: 5, rotation: 0 }], catalog);

        expect(outlines.map((o) => o.instanceId)).toEqual(['a', 'b', 'c', 'd']);
    });

    it('marks overlapping parts and parts hanging off the board', () => {
        const problems = findPlacementProblems(buildOutlines(placed, catalog), 50, 40);

        expect([...problems].sort()).toEqual(['a', 'b', 'd']);
    });

    it('rejects a new position that collides with an existing part', () => {
        const outlines = buildOutlines(placed.slice(2, 3), catalog);
        const points = outlineOf({ x: 30, y: 20, rotation: 0 }, getFootprint('0805'));

        expect(checkPlacement(points, outlines, 50, 40)).toEqual({ valid: false, outside: false, conflicts: ['c'] });
    });

    it('accepts a free position inside the board', () => {
        const outlines = buildOutlines(placed.slice(2, 3), catalog);
        const points = outlineOf({ x: 5, y: 5, rotation: 0 }, getFootprint('0805'));

        expect(checkPlacement(points, outlines, 50, 40).valid).toBe(true);
    });
});

describe('getFootprint', () => {
    it('falls back to a default footprint and warns for an unknown name', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        const footprint = getFootprint('NOT-A-REAL-PACKAGE');

        expect(footprint.pads).toHaveLength(2);
        expect(warn).toHaveBeenCalledOnce();
        warn.mockRestore();
    });

    it.each(['0805', 'DIP-8', 'TQFP-32', 'TO-92'])('%s has pads with positive sizes', (name) => {
        const footprint = getFootprint(name);

        expect(footprint.pads.length).toBeGreaterThan(1);
        for (const pad of footprint.pads) {
            expect(pad.w).toBeGreaterThan(0);
            expect(pad.h).toBeGreaterThan(0);
        }
    });

    it('gives a DIP-8 eight drilled pads and a TQFP-32 thirty-two surface pads', () => {
        expect(getFootprint('DIP-8').pads.filter((p) => p.drill)).toHaveLength(8);
        const tqfp = getFootprint('TQFP-32').pads;
        expect(tqfp).toHaveLength(32);
        expect(tqfp.every((p) => !p.drill)).toBe(true);
    });
});
