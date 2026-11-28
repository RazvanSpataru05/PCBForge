export const SCHEMA_VERSION = 1;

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