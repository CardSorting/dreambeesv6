import { API_BASE_URL } from '../lib/api';

/**
 * World-Class Media Utilities for DreamBees
 * Handles URL resolution, proxying, and media type identification.
 */

/**
 * Checks if a string is a valid Data URI
 */
export const isDataUri = (url: string): boolean => {
    return url.startsWith('data:');
};

/**
 */
export const getMediaName = (url: string): string => {
    try {
        const parts = url.split('/');
        return parts[parts.length - 1] || 'unknown-media';
    } catch {
        return 'unknown-media';
    }
};
