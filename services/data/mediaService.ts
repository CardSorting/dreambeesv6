import { api } from '../../lib/api';
import { Scene } from '../../types';

export interface UploadMediaResponse {
    url: string;
    uploadUrl?: string;
    publicUrl?: string;
    key?: string;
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
     * Upload media using pre-signed URL (preferred) or base64 (fallback)
     */
    uploadMedia: async (base64Data: string, mimeType: string, isBase64: boolean = true): Promise<string> => {
        if (!isBase64) {
            // If not base64, assume it's a direct upload (though this method usually expects base64)
            // This is kept for backward compatibility if needed.
        }

        const payload = mimeType.startsWith('video')
            ? { videoBase64: base64Data, mimeType }
            : { audioBase64: base64Data, mimeType };

        const data = await api.post<UploadMediaResponse>('/upload-media', payload);
        return data.url;
    },

    /**
     * Get a pre-signed URL for direct upload
     */
    getUploadUrl: async (mimeType: string, folder: string = 'videos'): Promise<UploadMediaResponse> => {
        return api.post<UploadMediaResponse>('/get-upload-url', { mimeType, folder });
    },

    /**
     * Upload a Blob/File directly to a signed URL
     */
    uploadToSignedUrl: async (url: string, blob: Blob | File, mimeType: string): Promise<void> => {
        const response = await fetch(url, {
            method: 'PUT',
            body: blob,
            headers: {
                'Content-Type': mimeType
            }
        });

        if (!response.ok) {
            throw new Error(`Upload failed with status ${response.status}`);
        }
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
