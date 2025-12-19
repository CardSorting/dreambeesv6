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
    uploadFile: async (blob: Blob | File, mimeType: string, folder: string = 'videos'): Promise<string> => {
        // 1. Get signed URL
        console.log(`[storageService] Requesting upload URL for ${mimeType} in ${folder}`);
        const uploadInfo = await storageService.getUploadUrl(mimeType, folder);

        if (!uploadInfo.uploadUrl || !uploadInfo.publicUrl) {
            console.error('[storageService] Failed to get upload info', uploadInfo);
            throw new Error('Failed to get upload URL information from server');
        }

        // 2. Upload to storage
        console.log(`[storageService] Uploading to signed URL: ${uploadInfo.uploadUrl}`);
        await storageService.uploadToSignedUrl(uploadInfo.uploadUrl, blob, mimeType);

        // 3. Return the public URL
        console.log(`[storageService] Upload complete. Public URL: ${uploadInfo.publicUrl}`);
        return uploadInfo.publicUrl;
    }
};
