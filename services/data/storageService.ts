import { api } from '../../lib/api';

export interface UploadMediaResponse {
    url: string;
    uploadUrl?: string; // Pre-signed URL for PUT
    publicUrl?: string; // Final public URL
    key?: string;       // Storage key
}

export const storageService = {
    /**
     * Get a pre-signed URL for direct upload from the backend
     */
    getUploadUrl: async (mimeType: string, folder: string = 'videos'): Promise<UploadMediaResponse> => {
        return api.post<UploadMediaResponse>('/get-upload-url', { mimeType, folder });
    },

    /**
     * Upload a Blob/File directly to a signed URL using PUT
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
            throw new Error(`Upload failed with status ${response.status}: ${response.statusText}`);
        }
    },

    /**
     * Helper to handle the full flow: get signed URL -> upload -> return public URL
     */
    /**
     * Upload a Blob/File via backend proxy to bypass CORS
     */
    uploadFile: async (blob: Blob | File, mimeType: string, folder: string = 'videos'): Promise<string> => {
        console.log(`[storageService] Starting proxy upload for ${mimeType} in ${folder}`);

        try {
            // Use the proxy endpoint directly
            const response = await api.upload<{ publicUrl: string }>(
                '/upload-proxy',
                blob as File,
                'file',
                { folder }
            );

            console.log(`[storageService] Proxy upload complete. URL: ${response.publicUrl}`);
            return response.publicUrl;
        } catch (error) {
            console.error('[storageService] Proxy upload failed', error);
            throw error;
        }
    }
};
