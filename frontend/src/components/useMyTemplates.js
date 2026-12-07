import { useEffect, useState } from 'react';
import { getMyTemplates } from '../services/templateService';

export default function useMyTemplates(enabled) {
    const [templates, setTemplates] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!enabled) return;
        getMyTemplates()
            .then(setTemplates)
            .catch((err) => setError(err.message));
    }, [enabled]);

    return { templates, setTemplates, error };
}
