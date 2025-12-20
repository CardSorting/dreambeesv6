import { CanvasUtils } from '../utils/CanvasUtils';

export interface BitmapCacheEntry<T = any> {
    baseCanvas: OffscreenCanvas | HTMLCanvasElement;
    activeCanvas?: OffscreenCanvas | HTMLCanvasElement;
    layout: T;
    width: number;
    height: number;
    lastUsed: number;
}

/**
 * Service for managing offscreen canvas caches with LRU eviction.
 */
export class BitmapCacheService {
    private cache: Map<string, BitmapCacheEntry> = new Map();
    private readonly maxCacheSize: number;

    constructor(maxCacheSize = 50) {
        this.maxCacheSize = maxCacheSize;
    }

    public clear() {
        this.cache.clear();
    }

    public get(key: string): BitmapCacheEntry | undefined {
        const entry = this.cache.get(key);
        if (entry) {
            entry.lastUsed = Date.now();
        }
        return entry;
    }

    public set(key: string, entry: BitmapCacheEntry) {
        if (this.cache.size >= this.maxCacheSize) {
            this.evictLRU();
        }
        this.cache.set(key, entry);
    }

    /**
     * Creates and caches bitmaps for generic content.
     */
    public createEntry<T>(
        key: string,
        width: number,
        height: number,
        layout: T,
        renderFn: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, state: 'base' | 'active') => void,
        hasActiveState = false
    ): BitmapCacheEntry<T> {
        const baseCanvas = CanvasUtils.createOffscreenCanvas(width, height);
        const baseCtx = baseCanvas.getContext('2d') as unknown as CanvasRenderingContext2D;
        renderFn(baseCtx, 'base');

        let activeCanvas: OffscreenCanvas | HTMLCanvasElement | undefined;
        if (hasActiveState) {
            activeCanvas = CanvasUtils.createOffscreenCanvas(width, height);
            const activeCtx = activeCanvas.getContext('2d') as unknown as CanvasRenderingContext2D;
            renderFn(activeCtx, 'active');
        }

        const entry: BitmapCacheEntry<T> = {
            baseCanvas,
            activeCanvas,
            layout,
            width,
            height,
            lastUsed: Date.now()
        };

        this.set(key, entry);
        return entry;
    }

    private evictLRU() {
        let oldestKey = '';
        let oldestTime = Infinity;

        for (const [key, entry] of this.cache.entries()) {
            if (entry.lastUsed < oldestTime) {
                oldestTime = entry.lastUsed;
                oldestKey = key;
            }
        }

        if (oldestKey) {
            this.cache.delete(oldestKey);
        }
    }
}
