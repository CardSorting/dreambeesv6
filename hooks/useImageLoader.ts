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
export const useImageLoader = () => {
    const loadImage = useCallback(async (url: string): Promise<HTMLImageElement> => {
        const proxiedUrl = resolveProxiedUrl(url);
        const mediaName = getMediaName(url);
        const startTime = performance.now();

        logger.trackMedia(mediaName, 'start', undefined, { originalUrl: url, proxiedUrl });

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

            img.src = proxiedUrl;
        });
    }, []);

    const loadImageAsBitmap = useCallback(async (url: string): Promise<ImageBitmap> => {
        const img = await loadImage(url);
        if ('createImageBitmap' in window) {
            return await createImageBitmap(img);
        }
        throw new Error('createImageBitmap not supported in this browser');
    }, [loadImage]);

    return {
        loadImage,
        loadImageAsBitmap
    };
};
