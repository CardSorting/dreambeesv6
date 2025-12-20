import { KaraokeVideo, Scene } from '../types';

/**
 * Generates a stable gradient color pair based on the video ID.
 * This ensures the same video always has the same atmospheric colors.
 */
export const getVideoGradient = (videoId: string): [string, string] => {
    const gradients = [
        ['#6366f1', '#a855f7'], // Indigo to Purple
        ['#f43f5e', '#fb923c'], // Rose to Orange
        ['#06b6d4', '#3b82f6'], // Cyan to Blue
        ['#10b981', '#3b82f6'], // Emerald to Blue
        ['#8b5cf6', '#ec4899'], // Violet to Pink
    ];

    let hash = 0;
    for (let i = 0; i < videoId.length; i++) {
        hash = ((hash << 5) - hash) + videoId.charCodeAt(i);
        hash |= 0;
    }

    return gradients[Math.abs(hash) % gradients.length] as [string, string];
};

/**
 * Finds the active scene for a given time.
 * optimization: Assumes scenes are sorted by time.
 */
export const findActiveScene = (scenes: Scene[], currentTime: number): Scene | null => {
    if (!scenes || scenes.length === 0) return null;

    // Iterate backwards to find the first scene that starts before or at currentTime
    for (let i = scenes.length - 1; i >= 0; i--) {
        if (currentTime >= scenes[i].time) {
            return scenes[i];
        }
    }

    return scenes[0]; // Fallback to first scene
};
