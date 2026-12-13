import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getCheckoutStatus } from '../services/templateService';
import '../styles/MarketplacePage.css';
import usePageMeta from '../hooks/usePageMeta';

const POLL_MS = 2000;
const MAX_TRIES = 15;

export default function CheckoutCompletePage() {
    usePageMeta({ title: 'Payment' });
    const [params] = useSearchParams();
    const sessionId = params.get('session_id');
    const { user, loading } = useAuth();
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!user || !sessionId) return undefined;
        let cancelled = false;
        let timer = null;
        let tries = 0;

        const check = async () => {
            try {
                const status = await getCheckoutStatus(sessionId);
                if (cancelled) return;
                tries += 1;
                if ((status.status === 'open' || status.status === 'processing') && tries < MAX_TRIES) {
                    timer = window.setTimeout(check, POLL_MS);
                } else {
                    setResult(status);
                }
            } catch (err) {
                if (!cancelled) setError(err.status === 404 ? 'We couldn’t find this payment.' : err.message);
            }
        };
        check();

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [sessionId, user]);

    if (loading) return <div className="market__state">Loading…</div>;
    if (!user) return <Navigate to="/login" replace />;

    let content;
    if (!sessionId || error) {
        content = (
            <>
                <h1 className="market__name">Payment not found</h1>
                <p className="market__hint">{error ?? 'This link is missing its payment reference.'} No money was taken for it on this page.</p>
                <Link to="/" className="market__button">Back to the templates</Link>
            </>
        );
    } else if (!result) {
        content = (
            <>
                <h1 className="market__name">Confirming your payment…</h1>
                <p className="market__hint">This takes a few seconds. Keep this page open.</p>
            </>
        );
    } else if (result.status === 'paid') {
        content = (
            <>
                <p className="market__owned"><Check size={16} strokeWidth={2} aria-hidden="true" /> Payment received</p>
                <h1 className="market__name">{result.templateName ?? 'The template'} is yours</h1>
                <p className="market__hint">It opens read-only in the editor and stays in Purchased on your profile.</p>
                <div className="market__row">
                    <Link to={`/editor/${result.templateId}`} className="market__button market__button--primary">Open the board</Link>
                    <Link to="/profile" className="market__button">See your purchases</Link>
                </div>
            </>
        );
    } else if (result.status === 'expired') {
        content = (
            <>
                <h1 className="market__name">This checkout expired</h1>
                <p className="market__hint">Nothing was charged. Start again from the template page.</p>
                <Link to={`/marketplace/${result.templateId}`} className="market__button">Back to {result.templateName ?? 'the template'}</Link>
            </>
        );
    } else {
        content = (
            <>
                <h1 className="market__name">Your payment is still processing</h1>
                <p className="market__hint">
                    Stripe hasn’t confirmed it yet. The template appears in Purchased on your profile as soon as it does.
                </p>
                <Link to="/profile" className="market__button">Go to your profile</Link>
            </>
        );
    }

    return (
        <div className="market__state market__state--complete" aria-live="polite">
            {content}
        </div>
    );
}
