import { useCallback } from 'react';
import { resolveProxiedUrl, getMediaName } from '../utils/mediaUtils';
import { logger } from '../utils/observability';

/**
 * World-Class hook for robust and observable image loading.
 * Features:
 * - Automatic B2 Proxy resolution
 * - Atomic performance tracking
 * - Promise-based API
 * - Built-in error handling
 */
export interface ImageLoadOptions {
    width?: number;
    height?: number;
}

export const useImageLoader = () => {
    const loadImage = useCallback(async (
        url: string,
        options: ImageLoadOptions = {}
    ): Promise<HTMLImageElement> => {
        const proxiedUrl = resolveProxiedUrl(url, options.width, options.height);
        const mediaName = getMediaName(url);
        const startTime = performance.now();

        logger.trackMedia(mediaName, 'start', undefined, {
            originalUrl: url,
            proxiedUrl,
            dimensions: options.width ? `${options.width}x${options.height || 'auto'}` : 'original'
        });

        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "anonymous";

            img.onload = () => {
                const duration = performance.now() - startTime;
                // Note: We can't easily detect if it came from SW here without using fetch()
                // in useImageLoader, but the browser/SW handles it transparently.
                logger.trackMedia(mediaName, 'success', duration);
                resolve(img);
            };

            img.onerror = () => {
                const duration = performance.now() - startTime;
                logger.trackMedia(mediaName, 'error', duration);
                reject(new Error(`Failed to load image: ${url}`));
            };

            img.src = proxiedUrl;
        });
    }, []);

    const loadImageAsBitmap = useCallback(async (
        url: string,
        options: ImageLoadOptions = {}
    ): Promise<ImageBitmap> => {
        // For ImageBitmap, using fetch() is often cleaner and allows us to see the source
        const proxiedUrl = resolveProxiedUrl(url, options.width, options.height);
        const response = await fetch(proxiedUrl);
        const blob = await response.blob();

        const bitmap = await createImageBitmap(blob);
        return bitmap;
    }, []);

    return {
        loadImage,
        loadImageAsBitmap
    };
};
