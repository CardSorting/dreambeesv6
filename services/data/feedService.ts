import { api } from '../../lib/api';
import { KaraokeVideo } from '../../types';

export const GENRES = [
    'All', 'Pop', 'Rock', 'Hip Hop', 'R&B', 'Country', 'Electronic', 'Jazz', 'Classical'
];

export const feedService = {
    getVideos: async (cursor?: string, limit: number = 10, genre: string = 'All'): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
        const params = new URLSearchParams();
        if (cursor) params.append('cursor', cursor);
        if (limit) params.append('limit', limit.toString());
        if (genre && genre !== 'All') params.append('genre', genre);

        return api.get(`/feed?${params.toString()}`);
    },

    incrementViewCount: async (videoId: string): Promise<void> => {
        try {
            await api.post(`/feed/view/${videoId}`);
        } catch (e) {
            console.error('Failed to increment view count', e);
        }
    },

    formatViewCount: (count: number): string => {
        if (count >= 1000000) {
            return (count / 1000000).toFixed(1) + 'M';
        }
        if (count >= 1000) {
            return (count / 1000).toFixed(1) + 'k';
        }
        return count.toString();
    }
};
