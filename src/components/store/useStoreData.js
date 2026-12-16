import { useCallback, useEffect, useState } from 'react';
import { getStore } from '@/lib/storeApi';

// Loads a store's settings, categories and active products.
export const useStoreData = (store) => {
    const [state, setState] = useState({ status: 'loading', data: null, error: null });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setState({ status: 'loading', data: null, error: null });
        getStore(store, controller.signal)
            .then((data) => setState({ status: 'ready', data, error: null }))
            .catch((error) => {
                if (error?.name === 'AbortError') return;
                setState({ status: 'error', data: null, error });
            });
        return () => controller.abort();
    }, [store, attempt]);

    const retry = useCallback(() => {
        setState({ status: 'loading', data: null, error: null });
        setAttempt((n) => n + 1);
    }, []);

    return { ...state, retry };
};
