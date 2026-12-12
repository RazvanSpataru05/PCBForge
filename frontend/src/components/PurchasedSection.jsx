import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../services/imageService';
import { formatPrice } from '../services/marketplace';
import { getPurchases } from '../services/templateService';
import { versionLabel } from '../services/versionLabel';
import './TemplateCard.css';
import './MyTemplatesSection.css';

function PurchasedCard({ purchase }) {
    const { id, name, description, previewImagePath, authorName, versionCount, pricePaid, purchasedAt } = purchase;

    return (
        <Link to={`/editor/${id}`} className="template-card">
            <div className="template-card__top">
                <h3 className="template-card__title">{name}</h3>
            </div>

            {previewImagePath ? (
                <img className="template-card__image" src={imageUrl(previewImagePath)} alt={`Preview of ${name}`} />
            ) : (
                <div className="template-card__image template-card__image--empty"></div>
            )}

            <div className="template-card__bottom">
                <div className="template-card__date">by {authorName}</div>
                <div className="template-card__date">Bought: {purchasedAt.slice(0, 10)}</div>
                {versionCount > 0 && <div className="template-card__date">{versionLabel(versionCount)}</div>}
                <span className="template-card__price template-card__price--paid mono">Paid {formatPrice(pricePaid)}</span>
                <p className="template-card__description">{description || 'No description'}</p>
            </div>
        </Link>
    );
}

export default function PurchasedSection() {
    const [purchases, setPurchases] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        getPurchases()
            .then((list) => { if (!cancelled) setPurchases(list); })
            .catch((err) => { if (!cancelled) setError(err.message); });
        return () => { cancelled = true; };
    }, []);

    let content;
    if (error) {
        content = <p className="my-templates__status" role="alert">Couldn’t load your purchases: {error}</p>;
    } else if (!purchases) {
        content = <p className="my-templates__status">Loading purchases…</p>;
    } else if (purchases.length === 0) {
        content = (
            <div className="my-templates__empty">
                <p>Templates you buy show up here and open read-only in the editor.</p>
                <Link to="/" className="my-templates__browse">Browse public templates</Link>
            </div>
        );
    } else {
        content = (
            <div className="my-templates__grid">
                {purchases.map((p) => <PurchasedCard key={p.id} purchase={p} />)}
            </div>
        );
    }

    return (
        <section className="my-templates" aria-labelledby="purchased-title">
            <header className="my-templates__header">
                <h2 id="purchased-title" className="my-templates__title">Purchased</h2>
            </header>
            {content}
        </section>
    );
}
