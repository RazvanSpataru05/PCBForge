import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const FEATURES = [
    {
        title: 'Place parts',
        text: 'Drag footprints from the library onto the board. Parts that overlap or leave the board are blocked.',
    },
    {
        title: 'Route at 45°',
        text: 'Traces bend only at 45° and 90°, and clearance follows the nets they connect.',
    },
    {
        title: 'Vias on 2 or 4 layers',
        text: 'Through, blind and buried vias. The type follows the layers a via joins.',
    },
    {
        title: 'Every save is a version',
        text: 'Buyers get the finished board together with its whole version history.',
    },
];

const INTERVAL_MS = 4500;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function FeatureTicker() {
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());
    const [hovered, setHovered] = useState(false);

    const running = playing && !hovered;

    useEffect(() => {
        if (!running) return undefined;
        const timer = setInterval(() => setIndex((i) => (i + 1) % FEATURES.length), INTERVAL_MS);
        return () => clearInterval(timer);
    }, [running]);

    const feature = FEATURES[index];

    return (
        <section
            className="ticker"
            aria-roledescription="carousel"
            aria-label="What the editor does"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setHovered(true)}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setHovered(false);
            }}
        >
            <div
                className="ticker__slide"
                aria-live={running ? 'off' : 'polite'}
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${FEATURES.length}`}
            >
                <h2 key={`t${index}`} className="ticker__title">{feature.title}</h2>
                <p key={`p${index}`} className="ticker__text">{feature.text}</p>
            </div>

            <div className="ticker__controls">
                <button
                    type="button"
                    className="ticker__toggle"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? 'Pause feature carousel' : 'Play feature carousel'}
                >
                    {playing ? <Pause size={12} strokeWidth={2} /> : <Play size={12} strokeWidth={2} />}
                </button>
                {FEATURES.map((f, i) => (
                    <button
                        key={f.title}
                        type="button"
                        className={`ticker__dot${i === index ? ' ticker__dot--active' : ''}`}
                        onClick={() => setIndex(i)}
                        aria-label={`Show feature ${i + 1}: ${f.title}`}
                        aria-current={i === index ? 'true' : undefined}
                    />
                ))}
            </div>
        </section>
    );
}
