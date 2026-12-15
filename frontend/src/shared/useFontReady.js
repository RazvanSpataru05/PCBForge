import { useEffect, useState } from 'react';

const PROBE_FONT = '128px "JetBrains Mono Variable"';

export function useFontReady() {
    const [ready, setReady] = useState(() => document.fonts?.check?.(PROBE_FONT) ?? true);
    useEffect(() => {
        if (ready || !document.fonts) return;
        let cancelled = false;
        document.fonts.load(PROBE_FONT).then(() => {
            if (!cancelled) setReady(true);
        });
        return () => {
            cancelled = true;
        };
    }, [ready]);
    return ready;
}
