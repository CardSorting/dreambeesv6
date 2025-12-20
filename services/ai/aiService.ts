import { api } from '../../lib/api';

export const aiService = {
    /**
     * Generate lyrics (LRC) from audio
     */
    generateLyrics: async (audioUrl: string | null, audioBase64: string | null, mimeType: string) => {
        const data = await api.post<{ lrc: string }>('/generate-lrc', {
            audioUrl,
            audioBase64,
            mimeType
        });
        return data.lrc;
    },

    /**
     * Generate storyboard scenes from audio
     */
    generateStoryboard: async (
        audioUrl: string | null,
        audioBase64: string | null,
        mimeType: string,
        style: string,
        genre: string,
        aspectRatio?: string
    ) => {
        const data = await api.post<{ scenes: any[], lrc?: string, concept?: any }>('/generate-storyboard', {
            audioUrl,
            audioBase64,
            mimeType,
            style,
            genre,
            aspectRatio
        });
        return data;
    },

    /**
     * Generate a single image for a scene
     */
    generateImage: async (prompt: string, aspectRatio: string, imageUrls?: string[]) => {
        const data = await api.post<{ imageUrl: string }>('/generate-image', { prompt, aspectRatio, imageUrls });
        return data.imageUrl;
    }
};
