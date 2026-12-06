const PREFIX_BY_TYPE = {
    Resistor: 'R',
    Capacitor: 'C',
    Inductor: 'L',
    'Integrated Circuit': 'U',
    Diode: 'D',
    Transistor: 'Q',
    'Crystal Oscillator': 'Y',
    Fuse: 'F',
    Connector: 'J',
    Header: 'J',
    LED: 'LED',
    'USB Port': 'J',
    Relay: 'K',
    Buzzer: 'BZ',
    Potentiometer: 'RV',
    Heatsink: 'HS',
    Battery: 'BT',
    Switch: 'SW',
    Sensor: 'U',
    'Ferrite Bead': 'FB',
    Optocoupler: 'U',
    'Test Point': 'TP',
    'Mounting Hole': 'H',
    Antenna: 'AE',
    Transformer: 'T',
    'Development Board': 'A',
    Module: 'M',
};

export function prefixOf(type) {
    return PREFIX_BY_TYPE[type] ?? 'X';
}

export function assignDesignators(placedComponents, componentsById) {
    const counters = new Map();
    const result = new Map();
    for (const placed of placedComponents) {
        const component = componentsById.get(placed.componentId);
        if (!component) continue;
        const prefix = prefixOf(component.type);
        const next = (counters.get(prefix) ?? 0) + 1;
        counters.set(prefix, next);
        result.set(placed.instanceId, `${prefix}${next}`);
    }
    return result;
}
