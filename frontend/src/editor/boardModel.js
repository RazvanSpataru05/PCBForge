export const SCHEMA_VERSION = 1;

export const BOARD_MIN_MM = 10;
export const BOARD_MAX_MM = 500;
export const BOARD_STEP_MM = 0.5;

export const BOARD_PRESETS = [
    { label: '50×50', width: 50, height: 50 },
    { label: '100×80', width: 100, height: 80 },
    { label: '100×100', width: 100, height: 100 },
    { label: '160×100', width: 160, height: 100 },
];

export function clampBoardSize(value) {
    const snapped = Math.round(value / BOARD_STEP_MM) * BOARD_STEP_MM;
    return Math.min(BOARD_MAX_MM, Math.max(BOARD_MIN_MM, snapped));
}

export function createEmptyBoard(width = 100, height = 80) {
    return {
        schemaVersion: SCHEMA_VERSION,
        board: { width, height },
        components: [],
        traces: [],
        vias: [],
        texts: []
    };
}

export function createComponent(componentId, x, y, rotation = 0) {
    return {
        id: crypto.randomUUID(),
        componentId,
        x,
        y,
        rotation,
        designator: ''
    };
}

export function createTrace(layer, width, points) {
    return {
        id: crypto.randomUUID(),
        layer,
        width,
        points,
        from: null,
        to: null
    };
}

export function createText(content, x, y, rotation = 0, size = 1.5, layer = 'top') {
    return {
        id: crypto.randomUUID(),
        content,
        x,
        y,
        rotation,
        size,
        layer
    };
}