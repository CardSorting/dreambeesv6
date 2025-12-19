
import { KaraokeVideo, User } from '../../types';

export const GENRES = [
    'All', 'Pop', 'Rock', 'Hip Hop', 'R&B', 'Country', 'Electronic', 'Jazz', 'Classical'
];

export const getVideos = async (cursor?: string, limit: number = 10, genre: string = 'All'): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor);
    if (limit) params.append('limit', limit.toString());
    if (genre && genre !== 'All') params.append('genre', genre);

    const response = await fetch(`${API_URL}/feed?${params.toString()}`);
    if (!response.ok) {
        console.error(`Feed fetch failed: ${response.status} ${response.statusText} for URL ${API_URL}/feed?${params.toString()}`);
        const text = await response.text();
        console.error('Response body:', text);
        throw new Error(`Failed to fetch feed: ${response.status} ${response.statusText}`);
    }
    return response.json();
};

const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const getUserProfile = async (userId: string): Promise<User | null> => {
    const response = await fetch(`${API_URL}/profile/${userId}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Failed to fetch user profile');
    return response.json();
};

export const getUserVideos = async (userId: string): Promise<KaraokeVideo[]> => {
    const response = await fetch(`${API_URL}/profile/${userId}/videos`);
    if (!response.ok) throw new Error('Failed to fetch user videos');
    return response.json();
};

export const formatViewCount = (count: number): string => {
    if (count >= 1000000) {
        return (count / 1000000).toFixed(1) + 'M';
    }
    if (count >= 1000) {
        return (count / 1000).toFixed(1) + 'k';
    }
    return count.toString();
};

export const getBookmarkedVideos = async (userId: string): Promise<KaraokeVideo[]> => {
    const response = await fetch(`${API_URL}/profile/${userId}/bookmarks`);
    if (!response.ok) throw new Error('Failed to fetch bookmarks');
    return response.json();
};

export const updateUserProfile = async (userId: string, data: Partial<User>): Promise<void> => {
    const response = await fetch(`${API_URL}/profile/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to update profile');
};

export const isUsernameAvailable = async (username: string): Promise<boolean> => {
    // TODO: Implement backend check
    return true;
};

export const isBookmarked = async (userId: string, videoId: string): Promise<boolean> => {
    // Optimization: In a real app, we might check a local cache of IDs or a specific endpoint
    // For now, checking the list is safe but potentially slow if list is huge
    try {
        const bookmarks = await getBookmarkedVideos(userId);
        return bookmarks.some(v => v.id === videoId);
    } catch {
        return false;
    }
};

export const bookmarkVideo = async (userId: string, videoId: string): Promise<void> => {
    const response = await fetch(`${API_URL}/profile/${userId}/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId })
    });
    // API returns { isBookmarked: true/false } but for 'bookmarkVideo' we assume we want to add. 
    // If our API is a toggle, this might remove it if called when already bookmarked!
    // However, existing UI calls "bookmarkVideo" when NOT bookmarked. So toggle ON.
    if (!response.ok) throw new Error('Failed to bookmark video');
};

export const removeBookmark = async (userId: string, videoId: string): Promise<void> => {
    // Our backend uses a TOGGLE endpoint generally, but we implemented `toggleBookmark`.
    // If the UI logic explicitly splits add/remove, calling toggle when we know the state is correct.
    const response = await fetch(`${API_URL}/profile/${userId}/bookmarks`, {
        method: 'POST', // Bookmark endpoint is POST for toggle
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId })
    });
    if (!response.ok) throw new Error('Failed to remove bookmark');
};

export const incrementViewCount = async (videoId: string): Promise<void> => {
    try {
        await fetch(`${API_URL}/feed/view/${videoId}`, {
            method: 'POST'
        });
    } catch (e) {
        console.error('Failed to increment view count', e);
    }
};
