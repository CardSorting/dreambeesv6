import { uploadFileToStorage } from '../lib/storage.js';
import { AppError } from '../utils/AppError.js';
import { UploadMediaRequest } from '../schemas/mediaSchemas.js';

export class MediaService {
    async uploadMedia(data: UploadMediaRequest) {
        const base64Data = data.videoBase64 || data.audioBase64;

        if (!base64Data) {
            throw AppError.badRequest('Missing base64 data');
        }

        const type = data.mimeType;
        const folder = type.startsWith('audio') ? 'audio' : 'videos';

        const publicUrl = await uploadFileToStorage(base64Data, type, folder);
        return { url: publicUrl };
    }
}

export const mediaService = new MediaService();
