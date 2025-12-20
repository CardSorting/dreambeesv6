import { useRef, useEffect, useCallback } from 'react';
import { Scene } from '../../types';
import { useImageLoader } from '../useImageLoader';

import { getCDNUrl } from '../../utils/cdnUtils';

const MAX_IMAGE_CACHE = 15;

/**
 * World-Class Resource Cache for Visualizer
 * Manages preloading and caching of scene images using centralized utilities.
 */
export const useResourceCache = (
    scenes: Scene[],
    currentTime: number,
    width: number,
    onBitmapLoaded?: (url: string, bitmap: ImageBitmap) => void,
    onBitmapRemoved?: (url: string) => void
) => {
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const { loadImage } = useImageLoader();

    // Adaptive Preloading Window
    useEffect(() => {
        // Find current scene index
        const currentSceneIndex = scenes.findIndex((s, i) => {
            const next = scenes[i + 1];
            return currentTime >= s.time && (!next || currentTime < next.time);
        });

        // Define Window: Current scene + next 4 scenes
        const startIdx = Math.max(0, currentSceneIndex);
        const endIdx = Math.min(scenes.length - 1, currentSceneIndex + 4);

        // 1. Identify active URLs in the window
        const activeUrls = new Set<string>();
        for (let i = startIdx; i <= endIdx; i++) {
            if (scenes[i].imageUrl) activeUrls.add(scenes[i].imageUrl!);
        }

        // 2. Load missing images
        activeUrls.forEach(async (rawUrl) => {
            // CRITICAL: Transform URL via CDN utility.
            // This handles relative paths (e.g. 'generated/cache/...') and optimizes delivery.
            const url = getCDNUrl(rawUrl, { width });

            if (!imageCacheRef.current.has(rawUrl)) { // Check against rawUrl (key)
                try {
                    // Load and cache locally
                    const img = await loadImage(url, { width }); // Load transformed URL

                    if (!imageCacheRef.current.has(rawUrl)) { // Store by rawUrl (consistent key)
                        imageCacheRef.current.set(rawUrl, img);

                        // Generate bitmap for worker if callback provided
                        if (onBitmapLoaded && 'createImageBitmap' in window) {
                            const bitmap = await createImageBitmap(img);
                            onBitmapLoaded(rawUrl, bitmap);
                        }
                    }
                } catch (err) {
                    // Error handled in loader
                }
            }
        });

        // 3. Evict images outside the window
        // We keep a small buffer of previous scenes (e.g., 1 previous) to avoid thrashing on seek
        const keepWindowStart = Math.max(0, currentSceneIndex - 1);
        const keepUrls = new Set<string>();
        for (let i = keepWindowStart; i <= endIdx; i++) {
            if (scenes[i].imageUrl) keepUrls.add(scenes[i].imageUrl!);
        }

        for (const [url, img] of imageCacheRef.current.entries()) {
            if (!keepUrls.has(url)) {
                imageCacheRef.current.delete(url);
                if (onBitmapRemoved) {
                    onBitmapRemoved(url);
                }
            }
        }

    }, [scenes, currentTime, width, loadImage, onBitmapLoaded, onBitmapRemoved]);

    const getImage = useCallback((url: string) => {
        const img = imageCacheRef.current.get(url);
        if (!img || !img.complete || img.naturalWidth === 0) return null;
        return img;
    }, []);

    return { getImage };
};
