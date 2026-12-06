import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CircuitBoard } from 'lucide-react';
import { getLatestTemplates } from '../services/templateService';
import { imageUrl } from '../services/imageService';
import './TemplateCarousel.css';

const LATEST_COUNT = 12;

function CarouselCard({ template }) {
    const { name, description, previewImagePath, authorName, createdAt } = template;
    return (
        <li className="carousel__item">
            <article className="carousel-card">
                {previewImagePath ? (
                    <img
                        className="carousel-card__image"
                        src={imageUrl(previewImagePath)}
                        alt={`Blurred preview of ${name}`}
                        loading="lazy"
                    />
                ) : (
                    <div className="carousel-card__image carousel-card__image--empty">
                        <CircuitBoard size={28} strokeWidth={1.25} aria-hidden="true" />
                        <span>No preview yet</span>
                    </div>
                )}
                <div className="carousel-card__body">
                    <h3 className="carousel-card__name">{name}</h3>
                    {description && <p className="carousel-card__description">{description}</p>}
                    <p className="carousel-card__meta">
                        <span>by {authorName}</span>
                        <time className="mono" dateTime={createdAt}>{createdAt.slice(0, 10)}</time>
                    </p>
                </div>
            </article>
        </li>
    );
}

export default function TemplateCarousel({ loggedIn }) {
    const trackRef = useRef(null);
    const [templates, setTemplates] = useState(null);
    const [error, setError] = useState(null);
    const [edges, setEdges] = useState({ start: true, end: true });

    const fetchLatest = useCallback(() => (
        getLatestTemplates(LATEST_COUNT)
            .then(setTemplates)
            .catch((err) => setError(err.message))
    ), []);

    useEffect(() => {
        fetchLatest();
    }, [fetchLatest]);

    const retry = () => {
        setError(null);
        setTemplates(null);
        fetchLatest();
    };

    const updateEdges = useCallback(() => {
        const track = trackRef.current;
        if (!track) return;
        const max = track.scrollWidth - track.clientWidth;
        setEdges({ start: track.scrollLeft <= 1, end: track.scrollLeft >= max - 1 });
    }, []);

    useEffect(() => {
        const track = trackRef.current;
        if (!track) return undefined;
        updateEdges();
        const observer = new ResizeObserver(updateEdges);
        observer.observe(track);
        return () => observer.disconnect();
    }, [templates, updateEdges]);

    const scrollByPage = (direction) => {
        const track = trackRef.current;
        if (!track) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        track.scrollBy({ left: direction * track.clientWidth * 0.9, behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    let content;
    if (error) {
        content = (
            <div className="carousel__state" role="alert">
                <p>Couldn’t load templates: {error}</p>
                <button type="button" className="carousel__retry" onClick={retry}>Try again</button>
            </div>
        );
    } else if (!templates) {
        content = (
            <ul className="carousel__track" aria-busy="true">
                {[0, 1, 2].map((i) => (
                    <li key={i} className="carousel__item">
                        <div className="carousel-card carousel-card--loading" />
                    </li>
                ))}
            </ul>
        );
    } else if (templates.length === 0) {
        content = (
            <div className="carousel__state">
                <p>No public templates yet.</p>
                {loggedIn ? (
                    <Link to="/my-templates" className="carousel__retry">Publish one from My templates</Link>
                ) : (
                    <Link to="/register" className="carousel__retry">Create an account to publish yours</Link>
                )}
            </div>
        );
    } else {
        content = (
            <ul
                ref={trackRef}
                className="carousel__track"
                onScroll={updateEdges}
                tabIndex={0}
                aria-label="Latest public templates, scroll horizontally"
            >
                {templates.map((t) => <CarouselCard key={t.id} template={t} />)}
            </ul>
        );
    }

    const showControls = templates && templates.length > 0 && !(edges.start && edges.end);

    return (
        <section className="carousel" aria-roledescription="carousel" aria-labelledby="carousel-title">
            <header className="carousel__header">
                <div>
                    <h2 id="carousel-title" className="carousel__title">Latest public templates</h2>
                    <p className="carousel__subtitle">Newest first. Previews are blurred so a board can’t be copied before it’s bought.</p>
                </div>
                {showControls && (
                    <div className="carousel__controls">
                        <button
                            type="button"
                            className="carousel__button"
                            onClick={() => scrollByPage(-1)}
                            disabled={edges.start}
                            aria-label="Previous templates"
                        >
                            <ChevronLeft size={16} strokeWidth={1.75} />
                        </button>
                        <button
                            type="button"
                            className="carousel__button"
                            onClick={() => scrollByPage(1)}
                            disabled={edges.end}
                            aria-label="Next templates"
                        >
                            <ChevronRight size={16} strokeWidth={1.75} />
                        </button>
                    </div>
                )}
            </header>
            {content}
        </section>
    );
}
