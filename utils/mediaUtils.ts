import { API_BASE_URL } from '../lib/api';

/**
 * World-Class Media Utilities for DreamBees
 * Handles URL resolution, proxying, and media type identification.
 */

/**
 * Resolves a URL through the backend proxy if it's a Backblaze B2 URL.
 * This centralizes the logic formerly in useResourceCache.
 */
export const resolveProxiedUrl = (
    url: string | null | undefined,
    width?: number,
    height?: number
): string => {
    if (!url) return '';

    // Check if it's a Backblaze B2 URL
    if (url.includes('backblazeb2.com/file/')) {
        try {
            const parts = url.split('/file/');
            if (parts.length > 1) {
                const afterFile = parts[1];
                const keyIndex = afterFile.indexOf('/');
                if (keyIndex !== -1) {
                    const key = afterFile.substring(keyIndex + 1);
                    let proxyUrl = `${API_BASE_URL}/media/image-proxy?key=${encodeURIComponent(key)}`;

                    if (width) proxyUrl += `&w=${width}`;
                    if (height) proxyUrl += `&h=${height}`;

                    return proxyUrl;
                }
            }
        } catch (e) {
            console.error('[MediaUtils] Failed to parse B2 URL for proxy:', e);
        }
    }

    return url;
};

/**
 * Checks if a string is a valid Data URI
 */
export const isDataUri = (url: string): boolean => {
    return url.startsWith('data:');
};

/**
 * Extracts a human-readable filename from a B2 URL or Key
 */
export const getMediaName = (url: string): string => {
    try {
        const parts = url.split('/');
        return parts[parts.length - 1] || 'unknown-media';
    } catch {
        return 'unknown-media';
    }
};
