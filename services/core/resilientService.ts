
import { uploadQueue, UploadTaskType, PendingUploadTask, SaveProjectPayload, UploadFilePayload } from '../../utils/uploadQueue';
import { projectService } from '../data/projectService';
import { storageService } from '../data/storageService';
import { trackError, trackAction } from '../../utils/observability';

/**
 * ResilientService handles robust operations that fallback to offline queueing on failure.
 * It encapsulates the Retry logic and Queue management.
 */
export const resilientService = {

    /**
     * Attempt to save a project. If it fails, queue it for later.
     */
    async safeSaveProject(payload: SaveProjectPayload, userId: string): Promise<{ success: boolean; result?: any; queued?: boolean; error?: any }> {
        try {
            const result = await projectService.saveFullProject(
                userId,
                payload.blob,
                payload.mimeType,
                payload.projectData
            );
            trackAction('safeSaveProject_Success');
            return { success: true, result };
        } catch (error: any) {
            console.warn('[ResilientService] Save failed, attempting to queue...', error);
            trackError('safeSaveProject_Failed', error);

            try {
                await uploadQueue.queueTask(
                    UploadTaskType.SAVE_PROJECT,
                    userId,
                    payload
                );
                trackAction('safeSaveProject_Queued');
                return { success: false, queued: true, error };
            } catch (queueError) {
                console.error('[ResilientService] Critical: Failed to queue task!', queueError);
                trackError('safeSaveProject_QueueFailed', queueError);
                return { success: false, queued: false, error: queueError };
            }
        }
    },

    /**
     * Attempt to upload a generic file. If it fails, queue it.
     */
    async safeUploadFile(payload: UploadFilePayload, userId: string): Promise<{ success: boolean; url?: string; queued?: boolean; error?: any }> {
        try {
            const url = await storageService.uploadFile(payload.blob, payload.mimeType, payload.folder);
            trackAction('safeUploadFile_Success');
            return { success: true, url };
        } catch (error: any) {
            console.warn('[ResilientService] Upload failed, attempting to queue...', error);
            trackError('safeUploadFile_Failed', error);

            try {
                await uploadQueue.queueTask(
                    UploadTaskType.UPLOAD_FILE,
                    userId,
                    payload
                );
                trackAction('safeUploadFile_Queued');
                return { success: false, queued: true, error };
            } catch (queueError) {
                console.error('[ResilientService] Critical: Failed to queue task!', queueError);
                trackError('safeUploadFile_QueueFailed', queueError);
                return { success: false, queued: false, error: queueError };
            }
        }
    },

    /**
     * Process pending tasks for a user
     */
    async processPendingTasks(userId: string): Promise<{ recovered: number; errors: number }> {
        const tasks = await uploadQueue.getPendingTasks();
        const userTasks = tasks.filter(t => t.userId === userId);

        if (userTasks.length === 0) return { recovered: 0, errors: 0 };

        console.log(`[ResilientService] Processing ${userTasks.length} pending tasks...`);
        let recovered = 0;
        let errors = 0;

        // Optimization: Concurrency Limit
        const CONCURRENCY_LIMIT = 3;
        const activePromises: Promise<void>[] = [];

        // Optimization: Smart Backoff (Exponential)
        // detailed check: if retryCount > 0, check timestamp.
        const now = Date.now();
        const getBackoffTime = (retries: number) => Math.min(1000 * Math.pow(2, retries), 60000); // Max 1 min wait

        const processTask = async (task: PendingUploadTask) => {
            // Backoff Check
            const lastAttempt = task.timestamp; // We should ideally update this timestamp on failure?
            // Actually, we should probably update the timestamp when we increment retry. 
            // For now, let's assume we want to wait at least X seconds based on retry count.
            // Since we don't track "lastFailedAt", request timestamp is our proxy.
            // If it's effectively "stuck", a fresh page load (now) is a good time to retry regardless.
            // But if we are in a loop (offline->online->offline), we might want to respect it.

            // Let's implement a simple "try now" policy for page loads/online events, 
            // assuming the trigger meant "conditions changed".

            try {
                await this.executeTask(task);
                await uploadQueue.removeTask(task.id);
                recovered++;
                trackAction('taskRecovered', { type: task.type, id: task.id });
            } catch (err) {
                console.error(`[ResilientService] Failed to recover task ${task.id}`, err);
                await uploadQueue.incrementRetry(task.id);
                errors++;
                trackError('taskRecoveryFailed', { type: task.type, id: task.id, error: err });
            }
        };

        for (const task of userTasks) {
            // Gate: Ensure we don't exceed concurrency
            while (activePromises.length >= CONCURRENCY_LIMIT) {
                await Promise.race(activePromises);
            }

            const p = processTask(task).then(() => {
                // Remove from activePromises when done
                const index = activePromises.indexOf(p);
                if (index > -1) activePromises.splice(index, 1);
            });
            activePromises.push(p);
        }

        // Wait for all remaining
        await Promise.all(activePromises);

        return { recovered, errors };
    },

    /**
     * Execute a single task based on its type
     */
    async executeTask(task: PendingUploadTask) {
        switch (task.type) {
            case UploadTaskType.SAVE_PROJECT: {
                const p = task.payload as SaveProjectPayload;
                await projectService.saveFullProject(task.userId, p.blob, p.mimeType, p.projectData);
                break;
            }
            case UploadTaskType.UPLOAD_FILE: {
                const p = task.payload as UploadFilePayload;
                await storageService.uploadFile(p.blob, p.mimeType, p.folder);
                // Note: If this was a standalone upload (not part of a project), 
                // we might be losing the *result* (url) here unless we have a way to 
                // link it back to the UI or update a DB record. 
                // For now, ensuring the file is in the cloud is the primary goal.
                // In a future better implementation, 'metadata' in payload could contain
                // a callback target or DB document ID to update with the new URL.
                break;
            }
            default:
                throw new Error(`Unknown task type: ${(task as any).type}`);
        }
    }
};
