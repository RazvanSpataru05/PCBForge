export const LAYERS = [
    { id: 'top', name: 'Top', color: '#e0763a' },
    { id: 'in1', name: 'Inner 1', color: '#d1c13a' },
    { id: 'in2', name: 'Inner 2', color: '#b45fcf' },
    { id: 'bottom', name: 'Bottom', color: '#4f86d9' },
];

export const SILK_LAYERS = [
    { id: 'silk-top', name: 'Silkscreen top', side: 'top', color: '#f2f2f2' },
    { id: 'silk-bottom', name: 'Silkscreen bottom', side: 'bottom', color: '#e3b9ad' },
];

export const LAYER_COUNTS = [2, 4];
export const DEFAULT_LAYER_COUNT = 2;

export const CLEARANCE = 0.2;
export const TRACE_WIDTHS = [0.15, 0.25, 0.4, 0.6, 1.0];
export const DEFAULT_TRACE_WIDTH = 0.25;

export const VIA_SIZES = [
    { id: 'standard', name: 'Standard', diameter: 0.6, drill: 0.3 },
    { id: 'small', name: 'Small', diameter: 0.45, drill: 0.2 },
    { id: 'power', name: 'Power', diameter: 1.0, drill: 0.5 },
];

export const VIA_TYPE_NAMES = {
    through: 'Through',
    blind: 'Blind',
    buried: 'Buried',
};

export const VIA_TYPE_COLORS = {
    through: '#cfcfcf',
    blind: '#d9a441',
    buried: '#9a7fd6',
};

export const TEXT_SIZES = [0.8, 1, 1.5, 2, 3];
export const DEFAULT_TEXT_SIZE = 1;
export const TEXT_MIN_SIZE = 0.5;
export const TEXT_MAX_SIZE = 10;
export const TEXT_MAX_LENGTH = 64;
export const TEXT_CHAR_RATIO = 0.6;

const ORDER = LAYERS.map((l) => l.id);

export const layerById = (id) => LAYERS.find((l) => l.id === id);

export function copperLayers(count) {
    return count === 4 ? LAYERS : LAYERS.filter((l) => l.id === 'top' || l.id === 'bottom');
}

export const isInnerLayer = (id) => id === 'in1' || id === 'in2';

export function layerSpan(from, to) {
    const a = ORDER.indexOf(from);
    const b = ORDER.indexOf(to);
    return ORDER.slice(Math.min(a, b), Math.max(a, b) + 1);
}

export function viaType(from, to) {
    const outer = [from, to].filter((l) => !isInnerLayer(l)).length;
    if (outer === 2) return 'through';
    if (outer === 1) return 'blind';
    return 'buried';
}

export function viaSpans(count) {
    if (count !== 4) return [{ from: 'top', to: 'bottom' }];
    return [
        { from: 'top', to: 'bottom' },
        { from: 'top', to: 'in1' },
        { from: 'top', to: 'in2' },
        { from: 'bottom', to: 'in2' },
        { from: 'bottom', to: 'in1' },
        { from: 'in1', to: 'in2' },
    ];
}

export const spanKey = (span) => `${span.from}-${span.to}`;

export function spanLabel(span) {
    return `${layerById(span.from).name} → ${layerById(span.to).name}`;
}

export function viaSizeOf(via) {
    return VIA_SIZES.find((s) => s.diameter === via.diameter && s.drill === via.drill) ?? null;
}

export function textBoxSize(text) {
    return {
        w: Math.max(1, text.content.length) * text.size * TEXT_CHAR_RATIO,
        h: text.size,
    };
}
