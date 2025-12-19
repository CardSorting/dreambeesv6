import { useRef, useEffect, useCallback } from 'react';
import { Scene } from '../../types';
import { API_BASE_URL } from '../../lib/api';

const MAX_IMAGE_CACHE = 15;

/**
 * Helper to resolve a URL through the backend proxy if it's a B2 URL
 */
const resolveProxiedUrl = (url: string): string => {
    if (!url) return url;

    // Check if it's a Backblaze B2 URL
    if (url.includes('backblazeb2.com/file/')) {
        try {
            // Extract the key part after /file/bucket-name/
            // URL format: https://<endpoint>/file/<bucket>/<key>
            const parts = url.split('/file/');
            if (parts.length > 1) {
                const afterFile = parts[1];
                const keyIndex = afterFile.indexOf('/');
                if (keyIndex !== -1) {
                    const key = afterFile.substring(keyIndex + 1);
                    return `${API_BASE_URL}/media/image-proxy?key=${encodeURIComponent(key)}`;
                }
            }
        } catch (e) {
            console.error('Failed to parse B2 URL for proxy:', e);
        }
    }

    return url;
};

export const useResourceCache = (scenes: Scene[], width: number) => {
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

    // Preload Images
    useEffect(() => {
        scenes.forEach(scene => {
            if (scene.imageUrl && !imageCacheRef.current.has(scene.imageUrl)) {
                if (imageCacheRef.current.size >= MAX_IMAGE_CACHE) {
                    const firstKey = imageCacheRef.current.keys().next().value;
                    if (firstKey) imageCacheRef.current.delete(firstKey);
                }

                const proxiedUrl = resolveProxiedUrl(scene.imageUrl);
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => {
                    if ('createImageBitmap' in window) {
                        createImageBitmap(img).then(bitmap => {
                            window.dispatchEvent(new CustomEvent('visualizer-image-loaded', {
                                detail: { url: scene.imageUrl!, bitmap }
                            }));
                        });
                    }
                };
                img.onerror = () => {
                    console.error(`Failed to load image: ${scene.imageUrl} (Proxied: ${proxiedUrl})`);
                };
                img.src = proxiedUrl;
                imageCacheRef.current.set(scene.imageUrl, img);
            }
        });
    }, [scenes]);

    const getImage = useCallback((url: string) => {
        const img = imageCacheRef.current.get(url);
        if (!img || !img.complete || img.naturalWidth === 0) return null;
        return img;
    }, []);

    return { getImage };
};
