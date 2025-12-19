/**
 * Simple and efficient Least-Recently Used (LRU) Cache
 * Optimized for storing Buffer data and metadata.
 */
export class LruCache<K, V> {
    private cache: Map<K, V>;
    private maxSize: number;

    constructor(maxSize: number = 100) {
        this.cache = new Map<K, V>();
        this.maxSize = maxSize;
    }

    public get(key: K): V | undefined {
        const item = this.cache.get(key);
        if (item) {
            // "Refresh" the item by moving it to the end
            this.cache.delete(key);
            this.cache.set(key, item);
        }
        return item;
    }

    public set(key: K, value: V): void {
        if (this.cache.has(key)) {
            this.cache.delete(key);
        } else if (this.cache.size >= this.maxSize) {
            // Delete the least recently used (first item in Map iteration)
            const firstKey = this.cache.keys().next().value;
            if (firstKey !== undefined) {
                this.cache.delete(firstKey);
            }
        }
        this.cache.set(key, value);
    }

    public clear(): void {
        this.cache.clear();
    }

    public get size(): number {
        return this.cache.size;
    }
}
