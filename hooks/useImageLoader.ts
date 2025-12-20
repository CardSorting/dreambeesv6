import { useCallback } from 'react';
import { getMediaName } from '../utils/mediaUtils';
import { logger } from '../utils/observability';

/**
 * World-Class hook for robust and observable image loading.
 * Features:
 * - Atomic performance tracking
 * - Promise-based API
 * - Built-in error handling
 */
export interface ImageLoadOptions {
    width?: number; // Kept for interface compatibility, but effectively ignored for direct loading unless used for URL param construction manually
    height?: number;
}

export const useImageLoader = () => {
    const loadImage = useCallback(async (
        url: string,
        options: ImageLoadOptions = {}
    ): Promise<HTMLImageElement> => {
        // Direct URL usage - proxy logic removed
        const imageToLoad = url;
        const mediaName = getMediaName(url);
        const startTime = performance.now();

        logger.trackMedia(mediaName, 'start', undefined, {
            originalUrl: url,
            dimensions: options.width ? `${options.width}x${options.height || 'auto'}` : 'original'
        });

        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "anonymous";

            img.onload = () => {
                const duration = performance.now() - startTime;
                logger.trackMedia(mediaName, 'success', duration);
                resolve(img);
            };

            img.onerror = () => {
                const duration = performance.now() - startTime;
                logger.trackMedia(mediaName, 'error', duration);
                reject(new Error(`Failed to load image: ${url}`));
            };

            img.src = imageToLoad;
        });
    }, []);

    const loadImageAsBitmap = useCallback(async (
        url: string,
        options: ImageLoadOptions = {}
    ): Promise<ImageBitmap> => {
        const response = await fetch(url);
        const blob = await response.blob();

        const bitmap = await createImageBitmap(blob);
        return bitmap;
    }, []);



    return {
        loadImage,
        loadImageAsBitmap
    };
};
