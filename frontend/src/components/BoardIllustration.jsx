import { useEffect, useState } from 'react';
import '../styles/BoardIllustration.css';

const HOLES = [[30, 30], [570, 30], [30, 370], [570, 370]];

const PARTS = [
    { id: 'C1', label: [130, 102], pads: [[118, 120], [142, 120]], body: [124, 113, 12, 14] },
    { id: 'C2', label: [130, 282], pads: [[118, 300], [142, 300]], body: [124, 293, 12, 14] },
    { id: 'R1', label: [450, 92], pads: [[438, 110], [462, 110]], body: [444, 104, 12, 12] },
    { id: 'R2', label: [450, 152], pads: [[438, 170], [462, 170]], body: [444, 164, 12, 12] },
    { id: 'D1', label: [450, 332], pads: [[436, 350], [464, 350]], body: [443, 342, 14, 16] },
];

const U1_LEFT = [165, 190, 215, 240];
const J1_PINS = [140, 180, 220, 260];

const TOP_TRACES = [
    'M142 120 H196 L241 165',
    'M142 300 H181 L241 240',
    'M339 165 H383 L438 110',
    'M339 190 H418 L438 170',
    'M462 110 H510 L540 140',
    'M462 170 H530 L540 180',
    'M339 215 H535 L540 220',
    'M339 240 H360 L400 280',
    'M540 300 V260',
    'M241 215 H205',
    'M410 350 H436',
    'M118 120 H100 L90 130 V290 L100 300 H118',
];

const BOTTOM_TRACES = ['M400 280 H520 L540 300', 'M205 215 V330 L225 350 H410'];

const VIAS = [[400, 280], [540, 300], [205, 215], [410, 350]];

const HOLD_MS = 5000;
const LEAVE_MS = 400;

function useBuildCycle() {
    const [cycle, setCycle] = useState(0);
    const [leaving, setLeaving] = useState(false);

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
        let timer = null;
        const schedule = () => {
            timer = window.setTimeout(() => {
                if (document.hidden) {
                    schedule();
                    return;
                }
                setLeaving(true);
                timer = window.setTimeout(() => {
                    setLeaving(false);
                    setCycle((c) => c + 1);
                    schedule();
                }, LEAVE_MS);
            }, HOLD_MS);
        };
        schedule();
        return () => window.clearTimeout(timer);
    }, []);

    return { cycle, leaving };
}

export default function BoardIllustration() {
    const { cycle, leaving } = useBuildCycle();
    return (
        <svg
            className="board-art"
            viewBox="0 0 600 400"
            role="img"
            aria-label="A two-layer circuit board being laid out: parts are placed, then copper traces are routed between them with 45 degree bends."
        >
            <defs>
                <pattern id="board-art-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M20 0 H0 V20" fill="none" className="board-art__grid" />
                </pattern>
            </defs>

            <g key={cycle} className={leaving ? 'board-art__build board-art__build--leaving' : 'board-art__build'}>
                <g className="board-art__board">
                    <rect x="4" y="4" width="592" height="392" rx="14" className="board-art__mask" />
                    <rect x="4" y="4" width="592" height="392" rx="14" fill="url(#board-art-grid)" />
                    <rect x="4" y="4" width="592" height="392" rx="14" className="board-art__edge" pathLength="1" />
                    {HOLES.map(([x, y]) => (
                        <circle key={`${x}-${y}`} cx={x} cy={y} r="10" className="board-art__hole" />
                    ))}
                </g>

                <g className="board-art__bottom">
                    {BOTTOM_TRACES.map((d, i) => (
                        <path key={d} d={d} pathLength="1" className="board-art__trace board-art__trace--bottom" style={{ '--i': i + 8 }} />
                    ))}
                </g>

                <g className="board-art__top">
                    {TOP_TRACES.map((d, i) => (
                        <path key={d} d={d} pathLength="1" className="board-art__trace" style={{ '--i': i }} />
                    ))}
                </g>

                <g className="board-art__part" style={{ '--i': 0 }}>
                    <rect x="250" y="150" width="80" height="104" rx="3" className="board-art__body" />
                    <circle cx="262" cy="162" r="3" className="board-art__pin1" />
                    {U1_LEFT.map((y) => (
                        <g key={y}>
                            <rect x="232" y={y - 5} width="18" height="10" rx="1" className="board-art__pad" />
                            <rect x="330" y={y - 5} width="18" height="10" rx="1" className="board-art__pad" />
                        </g>
                    ))}
                </g>

                {PARTS.map((part, i) => (
                    <g key={part.id} className="board-art__part" style={{ '--i': i + 1 }}>
                        {part.pads.map(([x, y]) => (
                            <rect key={x} x={x - 6} y={y - 7} width="12" height="14" rx="1" className="board-art__pad" />
                        ))}
                        <rect x={part.body[0]} y={part.body[1]} width={part.body[2]} height={part.body[3]} className="board-art__body" />
                    </g>
                ))}

                <g className="board-art__part" style={{ '--i': 6 }}>
                    <rect x="524" y="122" width="32" height="156" rx="2" className="board-art__outline" />
                    {J1_PINS.map((y, i) => (
                        i === 0
                            ? <rect key={y} x="529" y={y - 11} width="22" height="22" className="board-art__pad" />
                            : <circle key={y} cx="540" cy={y} r="11" className="board-art__pad" />
                    ))}
                    {J1_PINS.map((y) => <circle key={`d${y}`} cx="540" cy={y} r="4" className="board-art__drill" />)}
                </g>

                <g className="board-art__vias">
                    {VIAS.map(([x, y]) => (
                        <g key={`${x}-${y}`}>
                            <circle cx={x} cy={y} r="8" className="board-art__via" />
                            <circle cx={x} cy={y} r="3.5" className="board-art__drill" />
                        </g>
                    ))}
                </g>

                <g className="board-art__silk">
                    <text x="290" y="140">U1</text>
                    {PARTS.map((part) => (
                        <text key={part.id} x={part.label[0]} y={part.label[1]}>{part.id}</text>
                    ))}
                    <text x="540" y="112">J1</text>
                    <text x="52" y="380" className="board-art__title">SENSOR-01 rev B</text>
                </g>
            </g>
        </svg>
    );
}
