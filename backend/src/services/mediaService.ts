import { uploadFileToStorage, uploadFileToStorageStream, getPresignedUploadUrl, resolvePublicUrl } from '../lib/storage.js';
import { AppError } from '../utils/AppError.js';
import { UploadMediaRequest, GetUploadUrlRequest } from '../schemas/mediaSchemas.js';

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

    async getUploadUrl(data: GetUploadUrlRequest) {
        const { mimeType, folder } = data;
        const result = await getPresignedUploadUrl(mimeType, folder);
        const publicUrl = resolvePublicUrl(result.key);

        return {
            uploadUrl: result.url,
            publicUrl,
            key: result.key
        };
    }

    async uploadMediaProxy(file: Express.Multer.File, folder: string = 'uploads') {
        const publicUrl = await uploadFileToStorageStream(file, folder);
        return publicUrl;
    }
}

export const mediaService = new MediaService();
