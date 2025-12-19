import { api } from '../../lib/api';
import { Scene } from '../../types';

export interface UploadMediaResponse {
    url: string;
}

export interface ProjectCreationData {
    userId: string;
    name: string;
    videoUrl: string;
    style: string;
    aspectRatio: '16:9' | '9:16';
    duration: number;
    lrcContent: string;
    scenes: Scene[];
}

export const mediaService = {
    /**
     * Upload audio or video media
     */
    uploadMedia: async (base64Data: string, mimeType: string): Promise<string> => {
        const payload = mimeType.startsWith('video')
            ? { videoBase64: base64Data, mimeType }
            : { audioBase64: base64Data, mimeType };

        const data = await api.post<UploadMediaResponse>('/upload-media', payload);
        return data.url;
    },

    /**
     * Create a new project
     */
    createProject: async (projectData: ProjectCreationData) => {
        return api.post('/projects', projectData);
    },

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
    generateStoryboard: async (audioUrl: string | null, audioBase64: string | null, mimeType: string, style: string, genre: string) => {
        const data = await api.post<{ scenes: any[] }>('/generate-storyboard', {
            audioUrl,
            audioBase64,
            mimeType,
            style,
            genre
        });
        return data.scenes;
    },

    /**
     * Generate a single image for a scene
     */
    generateImage: async (prompt: string) => {
        const data = await api.post<{ imageUrl: string }>('/generate-image', { prompt });
        return data.imageUrl;
    }
};
