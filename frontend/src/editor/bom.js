import { assignDesignators, prefixOf } from './designators';

const toCents = (price) => Math.round(Number(price) * 100);

export const formatEuro = (cents) => (cents / 100).toFixed(2);

function designatorNumber(label) {
    const match = /(\d+)$/.exec(label);
    return match ? Number(match[1]) : 0;
}

export function compressDesignators(labels) {
    const sorted = [...labels].sort((a, b) => designatorNumber(a) - designatorNumber(b));
    const ranges = [];
    for (const label of sorted) {
        const last = ranges[ranges.length - 1];
        if (last && designatorNumber(label) === designatorNumber(last.end) + 1) {
            last.end = label;
        } else {
            ranges.push({ start: label, end: label });
        }
    }
    return ranges
        .map(({ start, end }) => {
            if (start === end) return start;
            const gap = designatorNumber(end) - designatorNumber(start);
            return `${start}${gap === 1 ? ', ' : '–'}${end}`;
        })
        .join(', ');
}

export function buildBom(placedComponents, componentsById) {
    const designators = assignDesignators(placedComponents, componentsById);
    const byComponent = new Map();

    for (const placed of placedComponents) {
        const component = componentsById.get(placed.componentId);
        if (!component) continue;
        let line = byComponent.get(component.id);
        if (!line) {
            const priced = component.price !== null && component.price !== undefined;
            line = {
                componentId: component.id,
                name: component.name,
                footprint: component.footprint,
                prefix: prefixOf(component.type),
                unitCents: priced ? toCents(component.price) : null,
                labels: [],
            };
            byComponent.set(component.id, line);
        }
        line.labels.push(designators.get(placed.instanceId));
    }

    const lines = [...byComponent.values()]
        .map((line) => ({
            ...line,
            quantity: line.labels.length,
            designators: compressDesignators(line.labels),
            totalCents: line.unitCents === null ? null : line.unitCents * line.labels.length,
        }))
        .sort((a, b) => a.prefix.localeCompare(b.prefix) || a.name.localeCompare(b.name));

    const priced = lines.filter((line) => line.totalCents !== null);

    return {
        lines,
        partCount: lines.reduce((sum, line) => sum + line.quantity, 0),
        totalCents: priced.reduce((sum, line) => sum + line.totalCents, 0),
        unpricedCount: lines.length - priced.length,
    };
}
