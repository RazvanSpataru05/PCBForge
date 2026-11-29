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
};

const DEFAULT_FOOTPRINT = {
    body: { w: 2, h: 1.2 },
    pads: [rect(-0.9, 0, 1, 1.2), rect(0.9, 0, 1, 1.2)],
};

export function getFootprint(name) {
    const fp = FOOTPRINTS[name];
    if (!fp) {
        console.warn('Unknown Footprint: "${name}"');
        return DEFAULT_FOOTPRINT;
    }
    return fp;
}