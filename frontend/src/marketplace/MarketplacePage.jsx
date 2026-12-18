import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Check, CircuitBoard, Lock } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { imageUrl } from '../services/imageService';
import { formatPrice } from '../services/marketplace';
import { loadStripe } from '../services/stripe';
import { getMarketplaceTemplate, startCheckout } from '../services/templateService';
import { versionLabel } from '../shared/versionLabel';
import './MarketplacePage.css';
import usePageMeta from '../shared/usePageMeta';

const PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

let checkoutQueue = Promise.resolve();

function formatMm(value) {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function EmbeddedCheckout({ templateId }) {
    const containerRef = useRef(null);
    const [error, setError] = useState(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let cancelled = false;
        let checkout = null;

        const run = checkoutQueue
            .then(() => loadStripe(PUBLISHABLE_KEY))    // loads Stripe card as iframe
            .then(async (stripe) => {
                if (cancelled) return;
                checkout = await stripe.createEmbeddedCheckoutPage({    // sends client secret to stripe
                    fetchClientSecret: () => startCheckout(templateId).then((r) => r.clientSecret),
                });
                if (cancelled) {
                    checkout.destroy?.();
                    checkout = null;
                    return;
                }
                checkout.mount(containerRef.current);
                setReady(true);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            });
        checkoutQueue = run;

        return () => {
            cancelled = true;
            checkout?.destroy?.();
            checkout = null;
        };
    }, [templateId]);

    if (error) {
        return (
            <p className="market__error" role="alert">
                Payment can’t start right now: {error}. Reload the page to try again.
            </p>
        );
    }

    return (
        <>
            {!ready && <p className="market__hint">Loading the payment form…</p>}
            <div ref={containerRef} className="market__checkout" />
        </>
    );
}

function PurchasePanel({ template }) {
    const { id, price, isOwner, isPurchased, canOpen, versionCount } = template;

    let body;
    if (isOwner) {
        body = (
            <>
                <p className="market__hint">This is your template. Buyers see this page.</p>
                <Link to={`/editor/${id}`} className="market__button">Open in the editor</Link>
            </>
        );
    } else if (isPurchased) {
        body = (
            <>
                <p className="market__owned"><Check size={14} strokeWidth={2} aria-hidden="true" /> You bought this template.</p>
                <Link to={`/editor/${id}`} className="market__button market__button--primary">Open the board</Link>
            </>
        );
    } else if (canOpen) {
        body = (
            <Link to={`/editor/${id}`} className="market__button market__button--primary">Open · free</Link>
        );
    } else if (price === null) {
        body = <p className="market__hint">The author hasn’t set a price yet.</p>;
    } else {
        body = (
            <>
                <EmbeddedCheckout templateId={id} />
                <p className="market__note">
                    <Lock size={12} strokeWidth={2} aria-hidden="true" />
                    Card details go straight to Stripe. PCBForge never sees them.
                </p>
            </>
        );
    }

    return (
        <aside className="market__panel" aria-label="Purchase">
            <p className="market__price mono">{price === null ? '–' : price === 0 ? 'Free' : formatPrice(price)}</p>
            <ul className="market__includes">
                <li><Check size={14} strokeWidth={2} aria-hidden="true" /> The board, read-only in the editor</li>
                {versionCount > 0 && (
                    <li><Check size={14} strokeWidth={2} aria-hidden="true" /> {versionLabel(versionCount)} of history</li>
                )}
                <li><Check size={14} strokeWidth={2} aria-hidden="true" /> The parts list with prices</li>
            </ul>
            {body}
        </aside>
    );
}

export default function MarketplacePage() {
    const { templateId } = useParams();
    const { user, loading } = useAuth();
    const [template, setTemplate] = useState(null);
    const [error, setError] = useState(null);
    usePageMeta({ title: template?.name ?? 'Marketplace' });

    useEffect(() => {
        if (!user) return undefined;
        let cancelled = false;
        getMarketplaceTemplate(templateId)
            .then((t) => { if (!cancelled) setTemplate(t); })
            .catch((err) => {
                if (cancelled) return;
                setError(err.status === 404 ? 'This template isn’t in the marketplace.' : err.message);
            });
        return () => { cancelled = true; };
    }, [templateId, user]);

    if (loading) return <div className="market__state">Loading…</div>;
    if (!user) return <Navigate to="/login" replace />;

    if (error) {
        return (
            <div className="market__state" role="alert">
                <p>{error}</p>
                <Link to="/" className="market__button">Back to the templates</Link>
            </div>
        );
    }

    if (!template) return <div className="market__state">Loading template…</div>;

    const { name, description, previewImagePath, authorName, width, height, layers, partCount } = template;

    return (
        <div className="market">
            <section className="market__template" aria-labelledby="market-title">
                <div className="market__media">
                    {previewImagePath ? (
                        <img className="market__image" src={imageUrl(previewImagePath)} alt={`Blurred preview of ${name}`} />
                    ) : (
                        <div className="market__image market__image--empty">
                            <CircuitBoard size={40} strokeWidth={1.25} aria-hidden="true" />
                            <span>No preview yet</span>
                        </div>
                    )}
                </div>
                <h1 id="market-title" className="market__name">{name}</h1>
                <p className="market__author">by {authorName}</p>
                {description && <p className="market__description">{description}</p>}
                {width != null && (
                    <dl className="market__facts">
                        <div>
                            <dt>Board size</dt>
                            <dd className="mono">{formatMm(width)} × {formatMm(height)} mm</dd>
                        </div>
                        <div>
                            <dt>Layers</dt>
                            <dd className="mono">{layers}</dd>
                        </div>
                        <div>
                            <dt>Parts</dt>
                            <dd className="mono">{partCount}</dd>
                        </div>
                    </dl>
                )}
            </section>

            <PurchasePanel template={template} />
        </div>
    );
}
