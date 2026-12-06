export const PX_PER_MM = 10;

const r = (v) => Math.round(v * 1000) / 1000;
const rect = (x, y, w, h) => ({ x: r(x), y: r(y), w, h, shape: "rect" });
const hole = (x, y, d, drill) => ({ x: r(x), y: r(y), w: d, h: d, shape: "circle", drill });

const twoPad = (bw, bh, padW, padH, pitch) => ({
    body: { w: bw, h: bh },
    pads: [rect(-pitch / 2, 0, padW, padH), rect(pitch / 2, 0, padW, padH)],
});

const twoHole = (bw, bh, pitch, d, drill, round = false) => ({
    body: { w: bw, h: bh, round },
    pads: [hole(-pitch / 2, 0, d, drill), hole(pitch / 2, 0, d, drill)],
});

const dual = (n, pitch, spacing, padW, padH, body, drill = null) => {
    const half = n / 2;
    const pads = [];
    for (let i = 0; i < half; i++) {
        const y = (i - (half - 1) / 2) * pitch;
        for (const x of [-spacing / 2, spacing / 2]) {
            pads.push(drill ? hole(x, y, padW, drill) : rect(x, y, padW, padH));
        }
    }
    return { body, pads };
}
const dip = (n) => dual(n, 2.54, 7.62, 1.6, 1.6, { w: 6.4, h: (n / 2) * 2.54 - 0.8 }, 0.8);

// ep = central terminal pad
const quad = (n, pitch, span, padL, padW, size, ep = 0) => {
    const per = n / 4;
    const pads = [];
    for (let i = 0; i < per; i++) {
        const o = (i - (per - 1) / 2) * pitch;
        pads.push(
            rect(-span / 2, o, padL, padW),
            rect(o, span / 2, padW, padL),
            rect(span / 2, o, padL, padW),
            rect(o, -span / 2, padW, padL)
        );
    }
    if (ep) pads.push(rect(0, 0, ep, ep));
    return { body: { w: size, h: size }, pads };
}

const header = (cols, rows) => {
    const pads = [];
    for (let c = 0; c < cols; c++)
        for (let rw = 0; rw < rows; rw++)
            pads.push(hole((c - (cols - 1) / 2) * 2.54, (rw - (rows - 1) / 2) * 2.54, 1.7, 1.0));
    return { body: { w: cols * 2.54, h: rows * 2.54 }, pads };
};

const row = (n, pitch, bw, bh, d, drill) => ({
    body: { w: bw, h: bh },
    pads: Array.from({ length: n }, (_, i) => hole((i - (n - 1) / 2) * pitch, 0, d, drill)),
});

const tp = (d) => ({ body: { w: d, h: d, round: true }, pads: [{ x: 0, y: 0, w: d, h: d, shape: "circle" }] });
const mh = (d, drill) => ({ body: { w: d, h: d, round: true }, pads: [hole(0, 0, d, drill)] });

const IN = 25.4;
const PIN = 2.54;
const pin = (x, y) => hole(x, y, 1.7, 1.0);
const npth = (x, y, d) => hole(x, y, d, d);

const pinModule = (perRow, rowSpacing, bw, bh, offsetY = 0) => {
    const ys = Array.from({ length: perRow }, (_, i) => offsetY + (i - (perRow - 1) / 2) * PIN);
    return {
        body: { w: bw, h: bh },
        pads: [
            ...ys.map((y) => pin(-rowSpacing / 2, y)),
            ...[...ys].reverse().map((y) => pin(rowSpacing / 2, y)),
        ],
    };
};

const headerAt = (pins, y, bw, bh, pitch = PIN) => ({
    body: { w: bw, h: bh },
    pads: pins.flatMap((n, rowIndex) =>
        Array.from({ length: n }, (_, i) => pin((i - (n - 1) / 2) * pitch, y + rowIndex * pitch))),
});

const shield = (widthIn, heightIn, pinsIn, holesIn) => {
    const at = ([x, y]) => [(x - widthIn / 2) * IN, (heightIn / 2 - y) * IN];
    return {
        body: { w: r(widthIn * IN), h: r(heightIn * IN) },
        pads: [
            ...pinsIn.map((p) => pin(...at(p))),
            ...holesIn.map((p) => npth(...at(p), 3.2)),
        ],
    };
};

const run = (count, from, step, y) => Array.from({ length: count }, (_, i) => [r(from + i * step), y]);

const UNO_PINS = [
    ...run(8, 1.1, 0.1, 0.1),
    ...run(6, 2.0, 0.1, 0.1),
    ...run(8, 2.6, -0.1, 2.0),
    ...run(10, 1.74, -0.1, 2.0),
];
const UNO_HOLES = [[0.55, 0.1], [0.6, 2.0], [2.6, 0.3], [2.6, 1.4]];

const MEGA_PINS = [
    ...run(8, 1.1, 0.1, 0.1),
    ...run(8, 2.0, 0.1, 0.1),
    ...run(8, 2.9, 0.1, 0.1),
    ...run(8, 2.6, -0.1, 2.0),
    ...run(10, 1.74, -0.1, 2.0),
    ...run(8, 2.74, 0.1, 2.0),
    ...run(18, 2.0, -0.1, 0).flatMap(([y]) => [[3.8, y], [3.9, y]]),
];
const MEGA_HOLES = [[0.55, 0.1], [0.6, 2.0], [2.6, 0.3], [2.6, 1.4], [3.55, 2.0], [3.8, 0.1]];

const castellated = (side, bottom, bw, bh, ep) => {
    const lastY = bh / 2 - 1.5;
    const sideYs = Array.from({ length: side }, (_, i) => lastY - (side - 1 - i) * 1.27);
    const padX = bw / 2 - 0.25;
    return {
        body: { w: bw, h: bh },
        pads: [
            ...sideYs.map((y) => rect(-padX, y, 1.5, 0.9)),
            ...Array.from({ length: bottom }, (_, i) => rect((i - (bottom - 1) / 2) * 1.27, bh / 2 - 0.25, 0.9, 1.5)),
            ...[...sideYs].reverse().map((y) => rect(padX, y, 1.5, 0.9)),
            rect(ep.x, ep.y, ep.size, ep.size),
        ],
    };
};

const sot23 = (perSide, pitch) => ({
    body: { w: 2.9, h: 1.6 },
    pads: [
        ...Array.from({ length: perSide }, (_, i) => rect((i - (perSide - 1) / 2) * pitch, 1.1, pitch * 0.62, 1.0)),
        ...Array.from({ length: perSide }, (_, i) => rect(((perSide - 1) / 2 - i) * pitch, -1.1, pitch * 0.62, 1.0)),
    ],
});

export const FOOTPRINTS = {

    "0402": twoPad(1.0, 0.5, 0.5, 0.6, 1.0),
    "0603": twoPad(1.6, 0.8, 0.8, 0.95, 1.6),
    "0805": twoPad(2.0, 1.25, 1.0, 1.45, 1.9),
    "1206": twoPad(3.2, 1.6, 1.15, 1.75, 3.0),
    "1210": twoPad(3.2, 2.5, 1.15, 2.7, 3.0),
    "3225-2P": twoPad(3.2, 2.5, 1.4, 2.5, 2.2),

    "AXIAL-10.16": twoHole(6.3, 2.5, 10.16, 1.8, 1.0),
    "RADIAL-2.5": twoHole(5, 5, 2.5, 1.6, 0.8, true),
    "RADIAL-5.0": twoHole(8, 8, 5.0, 1.8, 1.0, true),
    "ELEC-SMD-6.3": twoPad(6.6, 6.6, 2.6, 1.6, 5.8),
    "IND-SMD-5x5": twoPad(5, 5, 1.8, 3.0, 4.0),

    // diodes
    "SOD-123": twoPad(2.7, 1.6, 0.9, 1.2, 3.3),
    "SOD-323": twoPad(1.7, 1.25, 0.6, 0.8, 2.0),
    SMA: twoPad(4.3, 2.6, 1.8, 2.2, 4.0),
    SMB: twoPad(4.6, 3.6, 2.0, 2.4, 4.3),
    "DO-41": twoHole(5.2, 2.7, 10.16, 1.8, 1.0),

    // LEDs
    "LED-3MM": twoHole(3, 3, 2.54, 1.8, 1.0, true),
    "LED-5MM": twoHole(5, 5, 2.54, 1.8, 1.0, true),

    // fuses, crystals, antenna
    "FUSE-5x20": twoPad(20, 5, 2.0, 5.0, 22),
    HC49: twoHole(11.5, 4.7, 4.88, 1.5, 0.8),
    "3225": { body: { w: 3.2, h: 2.5 }, pads: [rect(-1.1, -0.85, 1.4, 1.15), rect(1.1, -0.85, 1.4, 1.15), rect(-1.1, 0.85, 1.4, 1.15), rect(1.1, 0.85, 1.4, 1.15)] },
    "5032": { body: { w: 5.0, h: 3.2 }, pads: [rect(-1.9, -1.1, 1.8, 1.4), rect(1.9, -1.1, 1.8, 1.4), rect(-1.9, 1.1, 1.8, 1.4), rect(1.9, 1.1, 1.8, 1.4)] },
    "ANT-CHIP-2450": twoPad(3.2, 1.6, 1.0, 1.4, 2.6),
    "SMA-EDGE": { body: { w: 6, h: 6 }, pads: [rect(0, 0, 1.5, 4.0), rect(-2.4, 0, 1.6, 4.5), rect(2.4, 0, 1.6, 4.5)] },

    // transistors
    "SOT-23": { body: { w: 2.9, h: 1.3 }, pads: [rect(-0.95, 1.0, 0.6, 1.0), rect(0.95, 1.0, 0.6, 1.0), rect(0, -1.0, 0.6, 1.0)] },
    "SOT-23-5": { body: { w: 2.9, h: 1.6 }, pads: [rect(-0.95, 1.2, 0.6, 1.0), rect(0, 1.2, 0.6, 1.0), rect(0.95, 1.2, 0.6, 1.0), rect(-0.95, -1.2, 0.6, 1.0), rect(0.95, -1.2, 0.6, 1.0)] },
    "SOT-223": { body: { w: 6.5, h: 3.5 }, pads: [rect(-2.3, 3.15, 1.0, 1.5), rect(0, 3.15, 1.0, 1.5), rect(2.3, 3.15, 1.0, 1.5), rect(0, -3.15, 3.3, 1.8)] },
    DPAK: { body: { w: 6.6, h: 6.1 }, pads: [rect(0, -1.9, 5.8, 5.4), rect(-2.285, 4.4, 1.6, 2.6), rect(2.285, 4.4, 1.6, 2.6)] },
    "TO-92": { body: { w: 4.5, h: 4.5, round: true }, pads: [hole(-2.54, 0, 1.4, 0.8), hole(0, 0, 1.4, 0.8), hole(2.54, 0, 1.4, 0.8)] },
    "TO-220": { body: { w: 10.2, h: 4.6 }, pads: [hole(-2.54, 0, 1.8, 1.1), hole(0, 0, 1.8, 1.1), hole(2.54, 0, 1.8, 1.1)] },

    // integrated circuits
    "SOIC-8": dual(8, 1.27, 5.4, 1.5, 0.6, { w: 3.9, h: 4.9 }),
    "SOIC-14": dual(14, 1.27, 5.4, 1.5, 0.6, { w: 3.9, h: 8.7 }),
    "SOIC-16": dual(16, 1.27, 5.4, 1.5, 0.6, { w: 3.9, h: 9.9 }),
    "TSSOP-16": dual(16, 0.65, 5.7, 1.5, 0.4, { w: 4.4, h: 5.0 }),
    "QFN-32": quad(32, 0.5, 4.8, 0.8, 0.3, 5, 3.1),
    "LQFP-48": quad(48, 0.5, 8.4, 1.5, 0.3, 7),
    "LQFP-64": quad(64, 0.5, 11.4, 1.5, 0.3, 10),
    "DIP-4": dip(4),
    "DIP-8": dip(8),
    "DIP-14": dip(14),
    "DIP-16": dip(16),
    "DIP-28": dip(28),
    "SOP-4": dual(4, 1.27, 6.2, 1.6, 0.6, { w: 4.4, h: 3.8 }),

    // headers
    "HEADER-1x02": header(1, 2),
    "HEADER-1x04": header(1, 4),
    "HEADER-1x06": header(1, 6),
    "HEADER-1x08": header(1, 8),
    "HEADER-1x10": header(1, 10),
    "HEADER-2x05": header(2, 5),
    "HEADER-2x10": header(2, 10),

    // connectors
    "JST-XH-2": row(2, 2.5, 9.9, 5.75, 1.7, 1.0),
    "JST-XH-3": row(3, 2.5, 12.4, 5.75, 1.7, 1.0),
    "JST-XH-4": row(4, 2.5, 14.9, 5.75, 1.7, 1.0),
    "SCREW-5.08-2": row(2, 5.08, 10.16, 7.5, 2.6, 1.3),
    "SCREW-5.08-3": row(3, 5.08, 15.24, 7.5, 2.6, 1.3),

    "BARREL-JACK": { body: { w: 14, h: 9 }, pads: [hole(-5.5, 0, 3.0, 1.6), hole(0.5, -4.5, 3.0, 1.6), hole(0.5, 4.5, 3.0, 1.6)] },
    RJ45: { body: { w: 16, h: 13.5 }, pads: Array.from({ length: 8 }, (_, i) => hole((i - 3.5) * 1.02, i % 2 ? -1.0 : 1.0, 0.9, 0.6)) },
    "USB-C-16P": {
        body: { w: 8.94, h: 7.3 },
        pads: [
            ...Array.from({ length: 12 }, (_, i) => rect((i - 5.5) * 0.5, -2.8, 0.3, 1.1)),
            hole(-4.32, -2.4, 1.0, 0.6), hole(4.32, -2.4, 1.0, 0.6),
            hole(-4.32, 1.5, 1.0, 0.6), hole(4.32, 1.5, 1.0, 0.6),
        ],
    },
    "USB-MICRO-B": {
        body: { w: 7.5, h: 5.0 },
        pads: [...Array.from({ length: 5 }, (_, i) => rect((i - 2) * 0.65, -1.5, 0.4, 1.35)), hole(-3.0, 1.0, 1.2, 0.8), hole(3.0, 1.0, 1.2, 0.8)],
    },
    "USB-A": { body: { w: 14.5, h: 13 }, pads: [hole(-3.5, 0, 1.6, 0.9), hole(-1.0, 0, 1.6, 0.9), hole(1.0, 0, 1.6, 0.9), hole(3.5, 0, 1.6, 0.9), hole(-6.5, 4, 2.4, 2.2), hole(6.5, 4, 2.4, 2.2)] },

    "RELAY-SRD": { body: { w: 19, h: 15.5 }, pads: [hole(-6, -6, 2.0, 1.2), hole(-6, 6, 2.0, 1.2), hole(6, -6, 2.0, 1.2), hole(6, 6, 2.0, 1.2), hole(0, -6, 2.0, 1.2)] },
    "BUZZER-9MM": twoHole(9, 9, 5.0, 1.6, 0.9, true),
    "BUZZER-12MM": twoHole(12, 12, 6.5, 1.6, 0.9, true),
    "POT-9MM": { body: { w: 9.5, h: 11 }, pads: [hole(-2.5, 5, 1.6, 1.0), hole(0, 5, 1.6, 1.0), hole(2.5, 5, 1.6, 1.0)] },
    "TRIMMER-3296": row(3, 2.54, 9.5, 4.8, 1.6, 0.9),
    "TACT-6x6": { body: { w: 6, h: 6 }, pads: [hole(-3.25, -2.25, 1.5, 1.0), hole(3.25, -2.25, 1.5, 1.0), hole(-3.25, 2.25, 1.5, 1.0), hole(3.25, 2.25, 1.5, 1.0)] },
    "SLIDE-SPDT": row(3, 2.0, 8.5, 3.5, 1.4, 0.8),
    "HOLDER-CR2032": { body: { w: 20, h: 20, round: true }, pads: [hole(-10.3, 0, 2.0, 1.2), hole(0, 0, 2.0, 1.2)] },
    "HOLDER-18650": { body: { w: 77, h: 21 }, pads: [hole(-37, 0, 2.5, 1.5), hole(37, 0, 2.5, 1.5)] },
    "HEATSINK-TO220": { body: { w: 14, h: 20 }, pads: [hole(0, 0, 3.2, 3.2)] },
    "TP-1.0": tp(1.0),
    "TP-1.5": tp(1.5),
    "MH-M2": mh(4.4, 2.2),
    "MH-M3": mh(6.0, 3.2),
    EE16: dual(10, 2.5, 12.5, 1.6, 1.6, { w: 16, h: 14 }, 0.9),

    // corrected packages
    "TQFP-32": quad(32, 0.8, 8.4, 1.5, 0.55, 7),
    "QFN-24": quad(24, 0.5, 3.9, 0.8, 0.25, 4, 2.6),
    "QFN-56": quad(56, 0.4, 6.9, 0.8, 0.2, 7, 3.2),
    "WSON-6": { body: { w: 2, h: 2 }, pads: [...dual(6, 0.65, 1.9, 0.7, 0.35, null).pads, rect(0, 0, 0.9, 1.6)] },
    "SOT-23-6": sot23(3, 0.95),
    "SOT-23-8": sot23(4, 0.65),
    "LGA-8-2.5": dual(8, 0.65, 2.05, 0.5, 0.35, { w: 2.5, h: 2.5 }),
    "DO-35": twoHole(3.8, 1.9, 7.62, 1.6, 0.8),
    "HC49-SMD": twoPad(11.4, 4.7, 5.6, 2.1, 8.5),
    "3215": twoPad(3.2, 1.5, 1.0, 1.8, 2.5),
    "1812": twoPad(4.5, 3.2, 1.3, 3.4, 4.3),
    "CASE-B-3528": twoPad(3.5, 2.8, 1.4, 2.4, 3.0),
    "LED-5050": { body: { w: 5, h: 5 }, pads: [rect(-2.45, -1.6, 1.5, 1.0), rect(-2.45, 1.6, 1.5, 1.0), rect(2.45, 1.6, 1.5, 1.0), rect(2.45, -1.6, 1.5, 1.0)] },
    "JST-PH-2": row(2, 2.0, 6.0, 4.5, 1.2, 0.75),
    "U.FL": { body: { w: 2.6, h: 3.0 }, pads: [rect(0, -1.5, 1.0, 1.05), rect(-1.475, 0, 1.05, 2.2), rect(1.475, 0, 1.05, 2.2)] },
    "HEADER-2x20": header(2, 20),
    "MICROSD-PUSH": {
        body: { w: 14, h: 15 },
        pads: [
            ...Array.from({ length: 8 }, (_, i) => rect((i - 3.5) * 1.1 - 0.8, -6.6, 0.7, 1.6)),
            rect(4.6, -6.6, 1.0, 1.6),
            rect(-6.9, -4.8, 1.4, 1.9), rect(6.9, -4.8, 1.4, 1.9),
            rect(-6.9, 5.4, 1.4, 1.9), rect(6.9, 5.4, 1.4, 1.9),
        ],
    },

    // RF and Wi-Fi modules soldered flat on the board
    "ESP32-WROOM-32": castellated(14, 10, 18, 25.5, { x: 0, y: 1.8, size: 5 }),
    "ESP32-S3-WROOM-1": castellated(14, 12, 18, 25.5, { x: 0, y: 1.8, size: 4 }),

    // development boards plugged in on 2.54 mm pins
    "ARDUINO-UNO-SHIELD": shield(2.7, 2.1, UNO_PINS, UNO_HOLES),
    "ARDUINO-MEGA-SHIELD": shield(4.0, 2.1, MEGA_PINS, MEGA_HOLES),
    "ARDUINO-NANO": pinModule(15, 15.24, 18, 45),
    "ARDUINO-PRO-MINI": pinModule(12, 15.24, 18, 33),
    "ESP32-DEVKITC-38": pinModule(19, 25.4, 28, 54.4, 2.5),
    "NODEMCU-ESP8266": pinModule(15, 22.86, 26, 48, 3),
    "WEMOS-D1-MINI": pinModule(8, 22.86, 25.6, 34.2, 4),
    "RPI-PICO": pinModule(20, 17.78, 21, 51),
    "XIAO": pinModule(7, 15.24, 17.8, 21),
    "STM32-BLUEPILL": pinModule(20, 15.24, 22.5, 53),

    // breakout modules
    "HC-05": headerAt([6], -16.7, 16, 37),
    "NRF24L01": headerAt([4, 4], -12, 15, 29),
    "MICROSD-MODULE": headerAt([6], -19, 24, 42),
};

const DEFAULT_FOOTPRINT = {
    body: { w: 2, h: 1.2 },
    pads: [rect(-0.9, 0, 1, 1.2), rect(0.9, 0, 1, 1.2)],
};

export function getFootprint(name) {
    const fp = FOOTPRINTS[name];
    if (!fp) {
        console.warn(`Unknown footprint: "${name}"`);
        return DEFAULT_FOOTPRINT;
    }
    return fp;
}