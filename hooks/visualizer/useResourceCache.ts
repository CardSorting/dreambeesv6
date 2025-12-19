import { useRef, useEffect, useCallback } from 'react';
import { Scene } from '../../types';
import { useImageLoader } from '../useImageLoader';

const MAX_IMAGE_CACHE = 15;

/**
 * World-Class Resource Cache for Visualizer
 * Manages preloading and caching of scene images using centralized utilities.
 */
export const useResourceCache = (scenes: Scene[], currentTime: number, width: number) => {
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const { loadImageAsBitmap, loadImage } = useImageLoader();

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
        activeUrls.forEach(async (url) => {
            if (!imageCacheRef.current.has(url)) {
                try {
                    // Load and cache locally
                    const img = await loadImage(url, { width });
                    if (!imageCacheRef.current.has(url)) { // Double check
                        imageCacheRef.current.set(url, img);

                        // Generate bitmap for worker
                        if ('createImageBitmap' in window) {
                            const bitmap = await createImageBitmap(img);
                            window.dispatchEvent(new CustomEvent('visualizer-image-loaded', {
                                detail: { url, bitmap }
                            }));
                        }
                    }
                } catch (err) {
                    // Error handled in loader
                }
            }
        });

        // 3. Evict images outside the window (Aggressive cleanup for performance)
        // We keep a small buffer of previous scenes (e.g., 1 previous) to avoid thrashing on seek
        const keepWindowStart = Math.max(0, currentSceneIndex - 1);
        const keepUrls = new Set<string>();
        for (let i = keepWindowStart; i <= endIdx; i++) {
            if (scenes[i].imageUrl) keepUrls.add(scenes[i].imageUrl!);
        }

        for (const [url, img] of imageCacheRef.current.entries()) {
            if (!keepUrls.has(url)) {
                imageCacheRef.current.delete(url);
                window.dispatchEvent(new CustomEvent('visualizer-image-removed', {
                    detail: { url }
                }));
            }
        }

    }, [scenes, currentTime, width, loadImage]);

    const getImage = useCallback((url: string) => {
        const img = imageCacheRef.current.get(url);
        if (!img || !img.complete || img.naturalWidth === 0) return null;
        return img;
    }, []);

    return { getImage };
};
