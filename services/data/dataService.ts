import { KaraokeVideo, User } from '../../types';
import { api } from '../../lib/api';

export const GENRES = [
    'All', 'Pop', 'Rock', 'Hip Hop', 'R&B', 'Country', 'Electronic', 'Jazz', 'Classical'
];

export const getVideos = async (cursor?: string, limit: number = 10, genre: string = 'All'): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor);
    if (limit) params.append('limit', limit.toString());
    if (genre && genre !== 'All') params.append('genre', genre);

    return api.get(`/feed?${params.toString()}`);
};

export const getUserProfile = async (userId: string): Promise<User | null> => {
    try {
        return await api.get(`/profile/${userId}`);
    } catch (e: any) {
        if (e.status === 404) return null;
        throw e;
    }
};

export const getUserVideos = async (userId: string): Promise<KaraokeVideo[]> => {
    return api.get(`/profile/${userId}/videos`);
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
    return api.get(`/profile/${userId}/bookmarks`);
};

export const updateUserProfile = async (userId: string, data: Partial<User>): Promise<void> => {
    return api.patch(`/profile/${userId}`, data);
};

export const isUsernameAvailable = async (username: string): Promise<boolean> => {
    // TODO: Implement backend check
    return true;
};

export const isBookmarked = async (userId: string, videoId: string): Promise<boolean> => {
    try {
        const bookmarks = await getBookmarkedVideos(userId);
        return bookmarks.some(v => v.id === videoId);
    } catch {
        return false;
    }
};

export const bookmarkVideo = async (userId: string, videoId: string): Promise<void> => {
    return api.post(`/profile/${userId}/bookmarks`, { videoId });
};

export const removeBookmark = async (userId: string, videoId: string): Promise<void> => {
    // Backend uses a toggle endpoint
    return api.post(`/profile/${userId}/bookmarks`, { videoId });
};

export const incrementViewCount = async (videoId: string): Promise<void> => {
    try {
        await api.post(`/feed/view/${videoId}`);
    } catch (e) {
        console.error('Failed to increment view count', e);
    }
};
