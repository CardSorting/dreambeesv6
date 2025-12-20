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

    // If it's already a CDN URL or not a firebase URL, leave it alone
    // (Unless we want to force EVERYTHING through, but safer to start with opt-in)
    if (!originalUrl.includes('firebasestorage.googleapis.com')) {
        return originalUrl;
    }

    try {
        const urlObj = new URL(originalUrl);
        const params = new URLSearchParams(urlObj.search);

        // Firebase storage URLs format: .../b/{bucket}/o/{path}?alt=media...
        // The "path" is URI encoded.
        // We typically want the path after `/o/`.

        const pathStart = urlObj.pathname.indexOf('/o/');
        if (pathStart === -1) return originalUrl;

        // Extract the path segment
        let path = urlObj.pathname.substring(pathStart + 3);

        // Decode it (Firebase encodes slashes as %2F)
        path = decodeURIComponent(path);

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

        let cdnUrl = `${CDN_ENDPOINT}/${path}`;

        if (trParams.length > 0) {
            // ImageKit classic URL based transformation
            cdnUrl = `${cdnUrl}?tr=${trParams.join(',')}`;
        }

        // CRITICAL: Preserve the 'alt=media' query param if it existed in the original Firebase URL.
        // Without this, ImageKit (fetching from Firebase) might receive a JSON metadata response
        // instead of the actual file content, breaking playback.
        const altParam = params.get('alt');
        if (altParam === 'media') {
            const separator = cdnUrl.includes('?') ? '&' : '?';
            cdnUrl = `${cdnUrl}${separator}alt=media`;
        }

        return cdnUrl;

    } catch (e) {
        console.error('Error transforming CDN URL:', e);
        return originalUrl;
    }
};
