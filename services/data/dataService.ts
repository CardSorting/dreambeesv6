
import { KaraokeVideo, User } from '../../types';

export const GENRES = [
    'All', 'Pop', 'Rock', 'Hip Hop', 'R&B', 'Country', 'Electronic', 'Jazz', 'Classical'
];

export const getVideos = async (): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
    return { videos: [], nextPageToken: null };
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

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
    const bookmarks = await getBookmarkedVideos(userId);
    return bookmarks.some(v => v.id === videoId);
};

export const bookmarkVideo = async (userId: string, videoId: string): Promise<void> => {
    // TODO: Implement backend endpoint for toggling bookmark
    console.log('Mock bookmark', userId, videoId);
};

export const removeBookmark = async (userId: string, videoId: string): Promise<void> => {
    // TODO: Implement backend endpoint for removing bookmark
    console.log('Mock remove bookmark', userId, videoId);
};

export const incrementViewCount = async (videoId: string): Promise<void> => {
    // TODO: Implement backend endpoint for view count
    console.log('Mock increment view count', videoId);
};
