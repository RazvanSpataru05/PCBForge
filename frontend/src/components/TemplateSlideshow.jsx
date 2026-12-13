import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CircuitBoard } from 'lucide-react';
import { imageUrl } from '../services/imageService';
import { templateAction } from '../services/marketplace';
import { versionLabel } from '../services/versionLabel';
import '../styles/TemplateSlideshow.css';

const ADVANCE_MS = 5000;
const SWIPE_PX = 40;

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function Slide({ template, index, total, active, loggedIn }) {
    const { name, description, previewImagePath, authorName, createdAt, versionCount } = template;
    const action = templateAction(template, loggedIn);

    const body = (
        <>
            <div className="slideshow__media">
                {previewImagePath ? (
                    <img
                        className="slideshow__image"
                        src={imageUrl(previewImagePath)}
                        alt={`Blurred preview of ${name}`}
                        draggable="false"
                    />
                ) : (
                    <div className="slideshow__image slideshow__image--empty">
                        <CircuitBoard size={40} strokeWidth={1.25} aria-hidden="true" />
                        <span>No preview yet</span>
                    </div>
                )}
            </div>
            <div className="slideshow__caption">
                <span className="slideshow__count mono">{index + 1} / {total}</span>
                <h3 className="slideshow__name">{name}</h3>
                {description && <p className="slideshow__description">{description}</p>}
                <p className="slideshow__meta">
                    <span>by {authorName}</span>
                    {versionCount > 0 && <span>{versionLabel(versionCount)}</span>}
                    <time className="mono" dateTime={createdAt}>{createdAt.slice(0, 10)}</time>
                </p>
                {action ? (
                    <Link
                        to={action.to}
                        className={action.primary ? 'slideshow__action slideshow__action--link slideshow__action--primary' : 'slideshow__action slideshow__action--link'}
                        tabIndex={active ? 0 : -1}
                        draggable="false"
                    >
                        {action.label}
                    </Link>
                ) : (
                    <span className="slideshow__action">Not for sale yet</span>
                )}
            </div>
        </>
    );

    return (
        <div
            className="slideshow__slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${total}: ${name}`}
            aria-hidden={!active}
        >
            <div className="slideshow__card">{body}</div>
        </div>
    );
}

export default function TemplateSlideshow({ templates, loggedIn }) {
    const [current, setCurrent] = useState(0);
    const [held, setHeld] = useState(false);
    const swipeStart = useRef(null);
    const total = templates.length;

    useEffect(() => {
        if (total < 2 || held || prefersReducedMotion()) return undefined;
        const timer = window.setTimeout(() => {
            if (!document.hidden) setCurrent((i) => (i + 1) % total);
        }, ADVANCE_MS);
        return () => window.clearTimeout(timer);
    }, [current, held, total]);

    const go = (step) => setCurrent((i) => (i + step + total) % total);

    const onPointerDown = (e) => {
        if (e.pointerType === 'mouse') return;
        swipeStart.current = e.clientX;
    };

    const onPointerUp = (e) => {
        if (swipeStart.current === null) return;
        const dx = e.clientX - swipeStart.current;
        swipeStart.current = null;
        if (Math.abs(dx) >= SWIPE_PX) go(dx < 0 ? 1 : -1);
    };

    const onKeyDown = (e) => {
        if (e.key === 'ArrowRight') go(1);
        else if (e.key === 'ArrowLeft') go(-1);
    };

    if (total === 0) return null;

    return (
        <section
            className="slideshow"
            aria-roledescription="carousel"
            aria-labelledby="slideshow-title"
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
            }}
            onKeyDown={onKeyDown}
        >
            <h2 id="slideshow-title" className="slideshow__title">Newest on PCBForge</h2>

            <div className="slideshow__viewport">
                <div
                    className="slideshow__track"
                    style={{ transform: `translateX(-${current * 100}%)` }}
                    aria-live={held ? 'polite' : 'off'}
                    onPointerDown={onPointerDown}
                    onPointerUp={onPointerUp}
                    onPointerCancel={() => { swipeStart.current = null; }}
                >
                    {templates.map((t, i) => (
                        <Slide key={t.id} template={t} index={i} total={total} active={i === current} loggedIn={loggedIn} />
                    ))}
                </div>

                {total > 1 && (
                    <>
                        <button type="button" className="slideshow__arrow slideshow__arrow--prev" onClick={() => go(-1)} aria-label="Previous template">
                            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button type="button" className="slideshow__arrow slideshow__arrow--next" onClick={() => go(1)} aria-label="Next template">
                            <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                    </>
                )}
            </div>

            {total > 1 && (
                <div className="slideshow__dots">
                    {templates.map((t, i) => (
                        <button
                            key={t.id}
                            type="button"
                            className="slideshow__dot"
                            aria-label={`Show ${t.name}`}
                            aria-current={i === current ? 'true' : undefined}
                            onClick={() => setCurrent(i)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}
