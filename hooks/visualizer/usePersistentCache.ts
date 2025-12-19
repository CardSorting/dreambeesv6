import { useCallback } from 'react';

const DB_NAME = 'DreamBeesMediaCache';
const STORE_NAME = 'images';
const DB_VERSION = 1;

/**
 * World-Class Persistent Cache Hook for Web
 * Leverages IndexedDB for true offline-first media persistence.
 */
export const usePersistentCache = () => {
    const getDB = useCallback(() => {
        return new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const db = (event.target as IDBOpenDBRequest).result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }, []);

    const getItem = useCallback(async (key: string): Promise<Blob | null> => {
        try {
            const db = await getDB();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(key);
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error);
            });
        } catch (e) {
            console.warn('[PersistentCache] Failed to get item:', e);
            return null;
        }
    }, [getDB]);

    const setItem = useCallback(async (key: string, blob: Blob): Promise<void> => {
        try {
            const db = await getDB();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.put(blob, key);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } catch (e) {
            console.warn('[PersistentCache] Failed to set item:', e);
        }
    }, [getDB]);

    return { getItem, setItem };
};
