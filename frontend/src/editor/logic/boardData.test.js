import { describe, expect, it } from 'vitest';
import { buildBom, formatEuro } from './bom';
import { assignDesignators, prefixOf } from './designators';
import { BOARD_PRESETS, clampBoardSize, createEmptyBoard } from './boardModel';
import { copperLayers, layerSpan, spanLabel, textBoxSize, viaSizeOf, viaSpans, viaType } from './layers';
import { versionLabel } from '../../shared/versionLabel';
import { imageUrl, validateImageFile } from '../../services/imageService';

const catalog = new Map([
    [1, { id: 1, name: '10k resistor', type: 'Resistor', footprint: '0805', price: 0.05 }],
    [2, { id: 2, name: '100nF capacitor', type: 'Capacitor', footprint: '0805', price: 0.1 }],
    [3, { id: 3, name: 'ATmega328P', type: 'Integrated Circuit', footprint: 'TQFP-32', price: 2.35 }],
    [4, { id: 4, name: 'Mystery part', type: 'Alien', footprint: '0805', price: null }],
]);

const place = (instanceId, componentId) => ({ instanceId, componentId, x: 0, y: 0, rotation: 0 });

describe('designators', () => {
    it('maps component types to standard prefixes and unknown types to X', () => {
        expect(prefixOf('Resistor')).toBe('R');
        expect(prefixOf('Integrated Circuit')).toBe('U');
        expect(prefixOf('LED')).toBe('LED');
        expect(prefixOf('Alien')).toBe('X');
    });

    it('numbers each prefix separately in placement order', () => {
        const result = assignDesignators(
            [place('a', 1), place('b', 2), place('c', 1), place('d', 3), place('e', 1)],
            catalog,
        );

        expect(Object.fromEntries(result)).toEqual({ a: 'R1', b: 'C1', c: 'R2', d: 'U1', e: 'R3' });
    });

    it('skips parts whose component is missing from the catalog', () => {
        const result = assignDesignators([place('a', 99), place('b', 1)], catalog);

        expect(Object.fromEntries(result)).toEqual({ b: 'R1' });
    });
});

describe('buildBom', () => {
    it('groups identical parts into one line with quantity and total', () => {
        const bom = buildBom([place('a', 1), place('b', 1), place('c', 1)], catalog);

        expect(bom.lines).toHaveLength(1);
        expect(bom.lines[0]).toMatchObject({ quantity: 3, unitCents: 5, totalCents: 15, designators: 'R1–R3' });
        expect(bom.partCount).toBe(3);
        expect(bom.totalCents).toBe(15);
    });

    it('avoids floating point errors in money totals', () => {
        const bom = buildBom([place('a', 2), place('b', 2), place('c', 2)], catalog);

        expect(bom.totalCents).toBe(30);
        expect(formatEuro(bom.totalCents)).toBe('0.30');
    });

    it('writes two neighbours with a comma and gaps as separate ranges', () => {
        const parts = [place('a', 1), place('b', 1), place('x', 2), place('c', 1), place('d', 1), place('e', 1)];
        const removed = parts.filter((p) => p.instanceId !== 'c');

        expect(buildBom(parts.slice(0, 2), catalog).lines[0].designators).toBe('R1, R2');
        expect(buildBom(removed, catalog).lines.find((l) => l.prefix === 'R').designators).toBe('R1–R4');
    });

    it('sorts lines by prefix and keeps unpriced parts out of the total', () => {
        const bom = buildBom([place('a', 3), place('b', 4), place('c', 1), place('d', 2)], catalog);

        expect(bom.lines.map((l) => l.prefix)).toEqual(['C', 'R', 'U', 'X']);
        expect(bom.unpricedCount).toBe(1);
        expect(bom.lines.find((l) => l.prefix === 'X').totalCents).toBeNull();
        expect(bom.totalCents).toBe(10 + 5 + 235);
    });

    it('returns an empty bill for an empty board', () => {
        expect(buildBom([], catalog)).toEqual({ lines: [], partCount: 0, totalCents: 0, unpricedCount: 0 });
    });
});

describe('formatEuro', () => {
    it.each([
        [0, '0.00'],
        [5, '0.05'],
        [1999, '19.99'],
        [100000, '1000.00'],
    ])('shows %d cents as %s', (cents, text) => {
        expect(formatEuro(cents)).toBe(text);
    });
});

describe('board size', () => {
    it.each([
        [5, 10],
        [10.2, 10],
        [33.3, 33.5],
        [499.9, 500],
        [800, 500],
        [-20, 10],
    ])('keeps %f mm at %f mm', (value, expected) => {
        expect(clampBoardSize(value)).toBe(expected);
    });

    it('starts with a 100 by 80 mm two-layer board', () => {
        expect(createEmptyBoard()).toEqual({ width: 100, height: 80, layers: 2 });
    });

    it('offers only presets that are inside the allowed size', () => {
        for (const preset of BOARD_PRESETS) {
            expect(clampBoardSize(preset.width)).toBe(preset.width);
            expect(clampBoardSize(preset.height)).toBe(preset.height);
        }
    });
});

describe('layers', () => {
    it('shows only top and bottom copper on a 2-layer board', () => {
        expect(copperLayers(2).map((l) => l.id)).toEqual(['top', 'bottom']);
        expect(copperLayers(4).map((l) => l.id)).toEqual(['top', 'in1', 'in2', 'bottom']);
    });

    it('lists every layer a via passes through, in either direction', () => {
        expect(layerSpan('top', 'in2')).toEqual(['top', 'in1', 'in2']);
        expect(layerSpan('bottom', 'in1')).toEqual(['in1', 'in2', 'bottom']);
    });

    it.each([
        ['top', 'bottom', 'through'],
        ['top', 'in1', 'blind'],
        ['in2', 'bottom', 'blind'],
        ['in1', 'in2', 'buried'],
    ])('a via from %s to %s is %s', (from, to, type) => {
        expect(viaType(from, to)).toBe(type);
    });

    it('offers only through vias on 2 layers and six spans on 4 layers', () => {
        expect(viaSpans(2)).toEqual([{ from: 'top', to: 'bottom' }]);
        expect(viaSpans(4)).toHaveLength(6);
        expect(spanLabel({ from: 'top', to: 'in1' })).toBe('Top → Inner 1');
    });

    it('recognises standard via sizes and returns null for custom ones', () => {
        expect(viaSizeOf({ diameter: 0.6, drill: 0.3 }).id).toBe('standard');
        expect(viaSizeOf({ diameter: 0.7, drill: 0.3 })).toBeNull();
    });

    it('grows the text box with the number of characters and the size', () => {
        expect(textBoxSize({ content: 'ABCD', size: 2 })).toEqual({ w: 4 * 2 * 0.6, h: 2 });
        expect(textBoxSize({ content: '', size: 1 }).w).toBeCloseTo(0.6);
    });
});

describe('versionLabel', () => {
    it('uses the singular only for one version', () => {
        expect(versionLabel(1)).toBe('1 version');
        expect(versionLabel(0)).toBe('0 versions');
        expect(versionLabel(4)).toBe('4 versions');
    });
});

describe('validateImageFile', () => {
    const file = (name, type, size = 1000) => ({ name, type, size });

    it.each([
        ['board.png', 'image/png'],
        ['photo.JPG', 'image/jpeg'],
        ['photo.jpeg', 'image/jpeg'],
    ])('accepts %s', (name, type) => {
        expect(validateImageFile(file(name, type))).toBeNull();
    });

    it.each([
        ['animation.gif', 'image/gif'],
        ['drawing.svg', 'image/svg+xml'],
        ['fake.png', 'text/html'],
        ['script.png.exe', 'application/octet-stream'],
    ])('rejects %s', (name, type) => {
        expect(validateImageFile(file(name, type))).toBe('Only .png and .jpg images are allowed.');
    });

    it('rejects an image over 12 MB and accepts exactly 12 MB', () => {
        expect(validateImageFile(file('big.png', 'image/png', 12 * 1024 * 1024 + 1))).toBe('The image must be at most 12 MB.');
        expect(validateImageFile(file('ok.png', 'image/png', 12 * 1024 * 1024))).toBeNull();
    });

    it('builds image urls through the api and returns null without a path', () => {
        expect(imageUrl('previews/abc.jpg')).toBe('/api/images/previews/abc.jpg');
        expect(imageUrl(null)).toBeNull();
        expect(imageUrl('')).toBeNull();
    });
});
