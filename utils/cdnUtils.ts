/**
 * Utility for handling CDN transformations
 * Currently configured for ImageKit.io + Firebase Storage
 */

// Replace this with your actual ImageKit ID from your dashboard
// Example: https://ik.imagekit.io/eggplays/
const CDN_ENDPOINT = import.meta.env.VITE_CDN_ENDPOINT || 'https://ik.imagekit.io/playmore';

interface CDNOptions {
    width?: number;
    height?: number;
    quality?: number; // 1-100
    format?: 'auto' | 'webm' | 'mp4' | 'jpg' | 'png';
    blur?: number;
}

/**
 * Transforms a Firebase Storage URL into a CDN URL.
 * 
 * Logic:
 * 1. Checks if it's a valid Firebase Storage URL.
 * 2. Extracts the path component (bucket name usually stripped or handled by CDN origin config).
 * 3. Constructs the new CDN URL with transformation parameters.
 */
export const getCDNUrl = (originalUrl: string | null | undefined, options: CDNOptions = {}): string => {
    if (!originalUrl) return '';

    // If it's already a CDN URL, leave it alone
    if (originalUrl.includes(CDN_ENDPOINT)) return originalUrl;

    // Check for Firebase Storage URL
    const isFirebaseUrl = originalUrl.includes('firebasestorage.googleapis.com');

    // Check for known relative storage paths (e.g. generated content or raw storage paths)
    // Sometimes backend might save "generated/cache/..." directly
    const isRelativeStoragePath =
        originalUrl.startsWith('generated/') ||
        originalUrl.startsWith('videos/') ||
        originalUrl.startsWith('audio/') ||
        originalUrl.includes('%2F'); // Encoded slash often indicates a storage path name

    if (!isFirebaseUrl && !isRelativeStoragePath && originalUrl.startsWith('http')) {
        // External non-firebase URL
        return originalUrl;
    }

    try {
        let path = '';
        let altParam: string | null = null;
        let finalCdnUrl = '';

        if (isFirebaseUrl) {
            const urlObj = new URL(originalUrl);
            const params = new URLSearchParams(urlObj.search);

            // Firebase storage URLs format: .../b/{bucket}/o/{path}?alt=media...
            const pathStart = urlObj.pathname.indexOf('/o/');
            if (pathStart === -1) return originalUrl;

            // Extract the path segment
            path = urlObj.pathname.substring(pathStart + 3);
            path = decodeURIComponent(path);
            altParam = params.get('alt');
        } else {
            // Assume relative path is the path itself (handling encoded slashes if needed)
            path = decodeURIComponent(originalUrl);
        }

        // Construct Query Params for ImageKit
        const trParams: string[] = [];

        // Auto-format and auto-quality are usually good defaults for images
        if (!options.format || options.format === 'auto') {
            trParams.push('f-auto');
        } else {
            trParams.push(`f-${options.format}`);
        }

        // Quality (default to auto if not specified, or fixed if needed)
        // Note: For video, f-auto might default to HLS/Dash effectively, or webm/mp4 depending on browser
        if (options.quality) trParams.push(`q-${options.quality}`);
        else if (path.match(/\.(jpg|jpeg|png|webp)$/i)) trParams.push('q-auto'); // Auto quality for images

        if (options.width) trParams.push(`w-${options.width}`);
        if (options.height) trParams.push(`h-${options.height}`);
        if (options.blur) trParams.push(`bl-${options.blur}`);

        // Construct final URL
        // ImageKit uses query param "tr" for transformations in some setups, 
        // or path-based /tr:opt/ in others. Query param is safer for simple integration.
        // However, for pure caching proxy, we just append path.

        // Construct final URL
        finalCdnUrl = `${CDN_ENDPOINT}/${path}`;

        if (trParams.length > 0) {
            // ImageKit classic URL based transformation
            finalCdnUrl = `${finalCdnUrl}?tr=${trParams.join(',')}`;
        }

        // CRITICAL: Preserve the 'alt=media' query param if it existed in the original Firebase URL.
        if (altParam === 'media') {
            const separator = finalCdnUrl.includes('?') ? '&' : '?';
            finalCdnUrl = `${finalCdnUrl}${separator}alt=media`;
        }

        return finalCdnUrl;

    } catch (e) {
        console.error('Error transforming CDN URL:', e);
        return originalUrl;
    }
};
