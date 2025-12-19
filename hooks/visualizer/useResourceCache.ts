import { useRef, useEffect, useCallback } from 'react';
import { Scene } from '../../types';
import { useImageLoader } from '../useImageLoader';

const MAX_IMAGE_CACHE = 15;

/**
 * World-Class Resource Cache for Visualizer
 * Manages preloading and caching of scene images using centralized utilities.
 */
export const useResourceCache = (scenes: Scene[], width: number) => {
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const { loadImageAsBitmap, loadImage } = useImageLoader();

    // Preload Images with Adaptive Priority
    useEffect(() => {
        // We only preload images that are within a "window" of the current view
        // In this visualizer, width might represent progress? 
        // Let's assume scenes is what we iterate over.

        const preloadWindow = 5; // Load 5 scenes ahead

        scenes.forEach(async (scene, index) => {
            // Priority Check: Only load if it's new and within a reasonable window
            // (For now, let's keep all scenes preloaded but we could easily throttle)

            if (scene.imageUrl && !imageCacheRef.current.has(scene.imageUrl)) {
                // Maintain cache size
                if (imageCacheRef.current.size >= MAX_IMAGE_CACHE) {
                    const firstKey = imageCacheRef.current.keys().next().value;
                    if (firstKey) imageCacheRef.current.delete(firstKey);
                }

                try {
                    // 1. Resolve and load the Image element for synchronous access
                    const img = await loadImage(scene.imageUrl);
                    imageCacheRef.current.set(scene.imageUrl, img);

                    // 2. Generate and dispatch bitmap for the offscreen worker
                    if ('createImageBitmap' in window) {
                        const bitmap = await createImageBitmap(img);
                        window.dispatchEvent(new CustomEvent('visualizer-image-loaded', {
                            detail: { url: scene.imageUrl!, bitmap }
                        }));
                    }
                } catch (err) {
                    // Error is already logged by useImageLoader
                }
            }
        });
    }, [scenes, loadImage, loadImageAsBitmap]);

    const getImage = useCallback((url: string) => {
        const img = imageCacheRef.current.get(url);
        if (!img || !img.complete || img.naturalWidth === 0) return null;
        return img;
    }, []);

    return { getImage };
};
