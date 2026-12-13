import '../styles/BoardStack3D.css';

const HOLES = [[14, 14], [346, 14], [14, 226], [346, 226]];
const VIAS = [[295, 140], [125, 135], [128, 115], [50, 60], [310, 210], [190, 175]];
const HEADER_PINS = [80, 100, 120, 140, 160];

const LAYERS = [
    {
        id: 'bottom',
        name: 'Bottom',
        color: '#4f86d9',
        traces: ['M50 60 V205 L60 215 H290 L319 186 V160', 'M190 175 H260 L295 140'],
    },
    {
        id: 'in2',
        name: 'Inner 2',
        color: '#b45fcf',
        traces: ['M128 115 H80 L50 85 V60', 'M128 115 H140 L160 95 H270 L295 120 V140'],
    },
    {
        id: 'in1',
        name: 'Inner 1',
        color: '#d1c13a',
        traces: ['M125 135 H140 L160 155 H265 L280 140 H295', 'M190 175 V195 L200 205 H305 L310 210'],
    },
    {
        id: 'top',
        name: 'Top',
        color: '#e0763a',
        traces: [
            'M218 95 H280 L295 80 H319',
            'M218 105 H285 L290 100 H319',
            'M218 115 H285 L290 120 H319',
            'M218 125 H225 L240 140 V185',
            'M218 135 H222 L232 145 V200 H262 V185',
            'M262 185 H290 L315 160 H319',
            'M319 140 H295',
            'M142 125 H110 L90 145',
            'M142 135 H125',
            'M142 115 H128',
            'M142 95 H135 L120 80 V60',
            'M142 105 H125 L105 85 L92 72 V60',
            'M200 77 V70 L210 60 H234',
            'M190 77 V60 L200 50 H246 V60',
            'M160 77 V50 L150 40 H70 L50 60',
            'M170 153 V200 L180 210 H310',
            'M190 153 V175',
        ],
    },
];

const U1_PINS = [95, 105, 115, 125, 135];
const U1_TOP = [160, 170, 180, 190, 200];

const TOP_PADS = [
    ...U1_PINS.flatMap((y) => [[138, y - 2, 8, 4], [214, y - 2, 8, 4]]),
    ...U1_TOP.flatMap((x) => [[x - 2, 73, 4, 8], [x - 2, 149, 4, 8]]),
    ...[66, 74, 82, 90].flatMap((x) => [[x - 2, 141, 4, 8], [x - 2, 173, 4, 8]]),
    [88, 56, 8, 8], [116, 56, 8, 8],
    [229, 56, 8, 8], [243, 56, 8, 8],
    [236, 181, 8, 8], [258, 181, 8, 8],
];

const PARTS = [
    { id: 'U1', x: 150, y: 85, w: 60, h: 60, d: 7, color: '#1c1c1e', kind: 'chip' },
    { id: 'U2', x: 60, y: 150, w: 34, h: 22, d: 5, color: '#1c1c1e', kind: 'chip' },
    { id: 'Y1', x: 95, y: 55, w: 22, h: 10, d: 6, color: '#b9bdc2' },
    { id: 'C1', x: 232, y: 56, w: 16, h: 8, d: 5, color: '#b0875a' },
    { id: 'R1', x: 239, y: 181, w: 24, h: 8, d: 4, color: '#26262a' },
    { id: 'J1', x: 310, y: 70, w: 18, h: 100, d: 14, color: '#151517', kind: 'header' },
];

const SILK = [
    ['U1', 180, 70], ['U2', 77, 190], ['Y1', 106, 48], ['C1', 240, 48], ['R1', 251, 200], ['J1', 319, 63],
];

function Layer({ layer, index }) {
    const isTop = layer.id === 'top';
    const isOuter = isTop || layer.id === 'bottom';

    return (
        <div className={`stack3d__layer stack3d__layer--${layer.id}`} style={{ '--n': index }}>
            <svg viewBox="0 0 360 240" className="stack3d__sheet" aria-hidden="true">
                <rect x="1" y="1" width="358" height="238" rx="10" className={isOuter ? 'stack3d__mask' : 'stack3d__core'} />
                {layer.traces.map((d) => (
                    <path key={d} d={d} className="stack3d__trace" stroke={layer.color} />
                ))}
                {isTop && TOP_PADS.map(([x, y, w, h]) => (
                    <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="0.6" className="stack3d__pad" />
                ))}
                {HEADER_PINS.map((y) => (
                    <circle key={y} cx="319" cy={y} r="6" className="stack3d__ring" stroke={layer.color} />
                ))}
                {VIAS.map(([x, y]) => (
                    <g key={`${x}-${y}`}>
                        <circle cx={x} cy={y} r="5" className="stack3d__via" />
                        <circle cx={x} cy={y} r="2" className="stack3d__drill" />
                    </g>
                ))}
                {HOLES.map(([x, y]) => (
                    <circle key={`${x}-${y}`} cx={x} cy={y} r="6" className="stack3d__drill" />
                ))}
                {isTop && SILK.map(([text, x, y]) => (
                    <text key={text} x={x} y={y} className="stack3d__silk">{text}</text>
                ))}
                {isTop && <text x="26" y="228" className="stack3d__silk stack3d__silk--title">FORGE-04 rev A</text>}
            </svg>

            {isTop && PARTS.map((part) => (
                <div
                    key={part.id}
                    className={`part3d${part.kind ? ` part3d--${part.kind}` : ''}`}
                    style={{ '--x': part.x, '--y': part.y, '--w': part.w, '--h': part.h, '--d': part.d, '--c': part.color }}
                >
                    <span className="part3d__face part3d__face--n" />
                    <span className="part3d__face part3d__face--w" />
                    <span className="part3d__face part3d__face--s" />
                    <span className="part3d__face part3d__face--e" />
                    <span className="part3d__face part3d__face--top" />
                </div>
            ))}
        </div>
    );
}

export default function BoardStack3D() {
    return (
        <figure className="stack3d">
            <div
                className="stack3d__viewport"
                role="img"
                aria-label="A four-layer circuit board tilted like a ramp. Its layers separate to show the traces on Top, Inner 1, Inner 2 and Bottom."
            >
                <div className="stack3d__scene">
                    {LAYERS.map((layer, i) => <Layer key={layer.id} layer={layer} index={i} />)}
                </div>
            </div>
            <figcaption className="stack3d__legend">
                {[...LAYERS].reverse().map((layer) => (
                    <span key={layer.id} className="stack3d__legend-item">
                        <span className="stack3d__swatch" style={{ background: layer.color }} aria-hidden="true" />
                        {layer.name}
                    </span>
                ))}
            </figcaption>
        </figure>
    );
}
