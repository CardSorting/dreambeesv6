
import { openDB, DBSchema } from 'idb';

// Define the types of tasks we can queue
export enum UploadTaskType {
    SAVE_PROJECT = 'SAVE_PROJECT',
    UPLOAD_FILE = 'UPLOAD_FILE' // Generic file upload if needed later
}

// Base interface for all tasks
interface BaseUploadTask {
    id: string;
    type: UploadTaskType;
    userId: string;
    timestamp: number;
    retryCount: number;
}

// Payload for saving an entire project (video + metadata)
export interface SaveProjectPayload {
    blob: Blob; // The video file
    mimeType: string;
    projectData: any; // Using any to avoid circular deps with types.ts, or import partial
}

// Payload for a generic file upload (e.g. an image)
export interface UploadFilePayload {
    blob: Blob;
    mimeType: string;
    folder: string;
    metadata?: any; // Optional context
}

// Union type for the queued item
export type PendingUploadTask = BaseUploadTask & {
    payload: SaveProjectPayload | UploadFilePayload;
};

interface UploadDB extends DBSchema {
    'pending-uploads': {
        key: string;
        value: PendingUploadTask;
    };
}

const DB_NAME = 'dreambees-offline-db';
const STORE_NAME = 'pending-uploads';

export const uploadQueue = {
    async getDB() {
        return openDB<UploadDB>(DB_NAME, 2, { // Version bumped
            upgrade(db, oldVersion, newVersion, transaction) {
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                }
                // Migration logic if needed, effectively we might clear old data or let it be incompatible
                // checking existence is safer.
            },
        });
    },

    /**
     * Queue a task for later execution
     */
    async queueTask(type: UploadTaskType, userId: string, payload: SaveProjectPayload | UploadFilePayload) {
        try {
            const db = await this.getDB();
            const id = crypto.randomUUID();
            const task: PendingUploadTask = {
                id,
                type,
                userId,
                timestamp: Date.now(),
                retryCount: 0,
                payload
            };
            await db.put(STORE_NAME, task);
            console.log(`[UploadQueue] Queued task ${type}:`, id);
            return id;
        } catch (e) {
            console.error('[UploadQueue] Failed to queue task:', e);
            // If IDB fails, we are in trouble.
        }
    },

    async getPendingTasks(): Promise<PendingUploadTask[]> {
        try {
            const db = await this.getDB();
            // Get all and sort by timestamp? IDB 'getAll' returns in key order usually.
            const tasks = await db.getAll(STORE_NAME);
            return tasks.sort((a, b) => a.timestamp - b.timestamp);
        } catch (e) {
            console.error('[UploadQueue] Failed to get pending tasks:', e);
            return [];
        }
    },

    async removeTask(id: string) {
        try {
            const db = await this.getDB();
            await db.delete(STORE_NAME, id);
            console.log('[UploadQueue] Removed task:', id);
        } catch (e) {
            console.error('[UploadQueue] Failed to remove task:', e);
        }
    },

    async incrementRetry(id: string) {
        try {
            const db = await this.getDB();
            const item = await db.get(STORE_NAME, id);
            if (item) {
                item.retryCount = (item.retryCount || 0) + 1;
                await db.put(STORE_NAME, item);
            }
        } catch (e) {
            console.error('[UploadQueue] Failed to increment retry:', e);
        }
    }
};
