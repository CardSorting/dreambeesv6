
import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { useProjectSave } from './useProjectSave';
import { resilientService } from '../services/core/resilientService';

export const useUploadRecovery = () => {
    const { user } = useAuth();
    const { saveProject } = useProjectSave();
    const [recovering, setRecovering] = useState(false);
    const [recoveredCount, setRecoveredCount] = useState(0);

    useEffect(() => {
        if (!user) return;

        const checkAndRecover = async () => {
            setRecovering(true);
            const { recovered, errors } = await resilientService.processPendingTasks(user.uid);
            setRecoveredCount(prev => prev + recovered);
            if (recovered > 0) {
                console.log(`[UploadRecovery] Recovered ${recovered} tasks.`);
            }
            if (errors > 0) {
                console.warn(`[UploadRecovery] ${errors} tasks failed to recover.`);
            }
            setRecovering(false);
        };

        const handleOnline = () => {
            console.log('[UploadRecovery] Network is online. Checking for pending uploads...');
            checkAndRecover();
        };

        checkAndRecover();

        window.addEventListener('online', handleOnline);
        return () => window.removeEventListener('online', handleOnline);
    }, [user]); // Run when user logs in

    return {
        recovering,
        recoveredCount
    };
};
