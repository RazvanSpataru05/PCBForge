import { useEffect, useRef, useState } from 'react';
import { loadTurnstile } from '../services/turnstile';

function TurnstileWidget({ siteKey, action, resetSignal = 0, onToken }) {
    const containerRef = useRef(null);
    const widgetIdRef = useRef(null);
    const onTokenRef = useRef(onToken);
    const [failed, setFailed] = useState(!siteKey);

    useEffect(() => {
        onTokenRef.current = onToken;
    });

    useEffect(() => {
        if (!siteKey) return undefined;
        let cancelled = false;

        loadTurnstile()
            .then((turnstile) => {
                if (cancelled || !containerRef.current) return;
                widgetIdRef.current = turnstile.render(containerRef.current, {
                    sitekey: siteKey,
                    action,
                    theme: 'dark',
                    size: 'flexible',
                    callback: (token) => onTokenRef.current(token),
                    'expired-callback': () => onTokenRef.current(null),
                    'error-callback': () => onTokenRef.current(null),
                });
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });

        return () => {
            cancelled = true;
            if (widgetIdRef.current !== null) {
                window.turnstile?.remove(widgetIdRef.current);
                widgetIdRef.current = null;
            }
        };
    }, [siteKey, action]);

    useEffect(() => {
        if (resetSignal === 0 || widgetIdRef.current === null) return;
        window.turnstile?.reset(widgetIdRef.current);
        onTokenRef.current(null);
    }, [resetSignal]);

    if (failed) {
        return (
            <p className="auth-form__error" role="alert">
                The security check could not load. Check your connection and reload the page.
            </p>
        );
    }

    return <div ref={containerRef} className="turnstile" />;
}

export default TurnstileWidget;
