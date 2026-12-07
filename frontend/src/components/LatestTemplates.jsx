import { Link } from 'react-router-dom';
import { CircuitBoard } from 'lucide-react';
import { imageUrl } from '../services/imageService';
import { versionLabel } from '../services/versionLabel';
import './LatestTemplates.css';

function LatestCard({ template }) {
    const { id, name, description, previewImagePath, authorName, createdAt, canOpen, versionCount } = template;
    const card = (
        <article className={canOpen ? 'latest-card latest-card--open' : 'latest-card'}>
            {previewImagePath ? (
                <img
                    className="latest-card__image"
                    src={imageUrl(previewImagePath)}
                    alt={`Blurred preview of ${name}`}
                    loading="lazy"
                />
            ) : (
                <div className="latest-card__image latest-card__image--empty">
                    <CircuitBoard size={28} strokeWidth={1.25} aria-hidden="true" />
                    <span>No preview yet</span>
                </div>
            )}
            <div className="latest-card__body">
                <h3 className="latest-card__name">{name}</h3>
                {description && <p className="latest-card__description">{description}</p>}
                <p className="latest-card__meta">
                    <span>by {authorName}</span>
                    {versionCount > 0 && <span>{versionLabel(versionCount)}</span>}
                    <time className="mono" dateTime={createdAt}>{createdAt.slice(0, 10)}</time>
                </p>
            </div>
        </article>
    );
    return (
        <li>
            {canOpen ? (
                <Link to={`/editor/${id}`} className="latest-card__link">
                    {card}
                </Link>
            ) : card}
        </li>
    );
}

export default function LatestTemplates({ templates, error, onRetry, loggedIn }) {
    let content;
    if (error) {
        content = (
            <div className="latest__state" role="alert">
                <p>Couldn’t load templates: {error}</p>
                <button type="button" className="latest__retry" onClick={onRetry}>Try again</button>
            </div>
        );
    } else if (!templates) {
        content = (
            <ul className="latest__grid" aria-busy="true">
                {[0, 1, 2].map((i) => (
                    <li key={i}>
                        <div className="latest-card latest-card--loading" />
                    </li>
                ))}
            </ul>
        );
    } else if (templates.length === 0) {
        content = (
            <div className="latest__state">
                <p>No public templates yet.</p>
                {loggedIn ? (
                    <Link to="/profile" className="latest__retry">Publish one from your profile</Link>
                ) : (
                    <Link to="/register" className="latest__retry">Create an account to publish yours</Link>
                )}
            </div>
        );
    } else {
        content = (
            <ul className="latest__grid">
                {templates.map((t) => <LatestCard key={t.id} template={t} />)}
            </ul>
        );
    }

    return (
        <section className="latest" aria-labelledby="latest-title">
            <header className="latest__header">
                <h2 id="latest-title" className="latest__title">Latest public templates</h2>
                <p className="latest__subtitle">Newest first. Previews are blurred so a board can’t be copied before it’s bought.</p>
            </header>
            {content}
        </section>
    );
}
