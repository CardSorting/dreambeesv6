import { api } from '../../lib/api';
import { User, KaraokeVideo } from '../../types';

export const profileService = {
    getUserProfile: async (userId: string): Promise<User | null> => {
        try {
            return await api.get(`/profile/${userId}`);
        } catch (e: any) {
            if (e.status === 404) return null;
            throw e;
        }
    },

    getUserVideos: async (userId: string): Promise<KaraokeVideo[]> => {
        return api.get(`/profile/${userId}/videos`);
    },

    updateUserProfile: async (userId: string, data: Partial<User>): Promise<void> => {
        return api.patch(`/profile/${userId}`, data);
    },

    getBookmarkedVideos: async (userId: string): Promise<KaraokeVideo[]> => {
        return api.get(`/profile/${userId}/bookmarks`);
    },

    bookmarkVideo: async (userId: string, videoId: string): Promise<void> => {
        return api.post(`/profile/${userId}/bookmarks`, { videoId });
    },

    removeBookmark: async (userId: string, videoId: string): Promise<void> => {
        // Backend uses a toggle endpoint usually, but if distinct, ensure correct route
        return api.post(`/profile/${userId}/bookmarks`, { videoId });
    },

    isBookmarked: async (userId: string, videoId: string): Promise<boolean> => {
        try {
            const bookmarks = await profileService.getBookmarkedVideos(userId);
            return bookmarks.some(v => v.id === videoId);
        } catch {
            return false;
        }
    },

    isUsernameAvailable: async (username: string): Promise<boolean> => {
        // Placeholder for backend check
        return true;
    }
};
