import { useEffect } from 'react';
import { trackAction, trackError, trackApi, trackPerformance } from '../utils/observability';

export const useObservability = () => {
    useEffect(() => {
        trackAction('Mount', { location: window.location.pathname });
        return () => {
            // trackAction('Unmount', { location: window.location.pathname });
        };
    }, []);

    return {
        trackAction,
        trackError,
        trackApi,
        trackPerformance
    };
};
