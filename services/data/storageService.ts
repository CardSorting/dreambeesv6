import { storage, auth } from '../../lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { v4 as uuidv4 } from 'uuid';

export interface UploadMediaResponse {
    url: string;
    key?: string;
}

export const storageService = {
    /**
     * Upload a Blob/File directly to Firebase Storage
     */
    uploadFile: async (blob: Blob | File, mimeType: string, folder: string = 'videos'): Promise<string> => {
        try {
            const user = auth.currentUser;
            if (!user) {
                throw new Error('User must be authenticated to upload files.');
            }

            let extension = mimeType.split('/')[1] || 'bin';
            if (extension.includes(';')) {
                extension = extension.split(';')[0];
            }

            // Organize by user ID for better security rules structure if needed later, 
            // or keep existing flattened structure but authenticated.
            // Using a simple folder structure as requested.
            const fileName = `${folder}/${user.uid}/${uuidv4()}.${extension}`;
            const storageRef = ref(storage, fileName);

            const metadata = {
                contentType: mimeType,
            };

            const snapshot = await uploadBytes(storageRef, blob, metadata);
            const downloadURL = await getDownloadURL(snapshot.ref);

            console.log(`[storageService] Upload complete. URL: ${downloadURL}`);
            return downloadURL;

        } catch (error) {
            console.error('[storageService] Upload failed', error);
            throw error;
        }
    },

    // Legacy methods removed as requested ("no backwards compatibility")
};
