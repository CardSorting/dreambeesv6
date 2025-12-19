// Re-export specific types/functions or redirect to new services
// This file is kept for backward compatibility during refactor
// Eventually, consumers should import directly from services/data/storageService or services/ai/aiService

import { storageService, UploadMediaResponse } from './storageService';
import { aiService } from '../../services/ai/aiService';
import { api } from '../../lib/api';
import { Scene } from '../../types';

export type { UploadMediaResponse };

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
    // --- STORAGE DELEGATION ---
    uploadMedia: async (base64Data: string, mimeType: string, isBase64: boolean = true) => {
        // Legacy method support if needed, but we prefer direct usage of storageService in new code
        // For now, functionality is moved to storageService if we want to support base64 upload there
        // But the new flow uses Blobs and signed URLs.
        // We will leave this legacy method here or implement a wrapper if strictly needed.
        // For this refactor, we are focusing on fixing the upload flow which uses `uploadToSignedUrl`

        // Mock implementation or direct API call if still used elsewhere
        const payload = mimeType.startsWith('video')
            ? { videoBase64: base64Data, mimeType }
            : { audioBase64: base64Data, mimeType };

        const data = await api.post<UploadMediaResponse>('/upload-media', payload);
        return data.url;
    },

    getUploadUrl: storageService.getUploadUrl,
    uploadToSignedUrl: storageService.uploadToSignedUrl,

    // --- AI DELEGATION ---
    generateLyrics: aiService.generateLyrics,
    generateStoryboard: aiService.generateStoryboard,
    generateImage: aiService.generateImage,

    // --- PROJECT ---
    // This could also be moved to a projectService, but leaving here for now or delegating
    createProject: async (projectData: ProjectCreationData) => {
        return api.post('/projects', projectData);
    },
};
