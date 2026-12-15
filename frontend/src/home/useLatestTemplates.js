import { useCallback, useEffect, useState } from 'react';
import { getLatestTemplates } from '../services/templateService';

export default function useLatestTemplates(count) {
    const [templates, setTemplates] = useState(null);
    const [error, setError] = useState(null);

    const fetchLatest = useCallback(() => (
        getLatestTemplates(count)
            .then(setTemplates)
            .catch((err) => setError(err.message))
    ), [count]);

    useEffect(() => {
        fetchLatest();
    }, [fetchLatest]);

    const retry = () => {
        setError(null);
        setTemplates(null);
        fetchLatest();
    };

    return { templates, error, retry };
}
