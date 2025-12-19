import { uploadFileToStorage, uploadFileToStorageStream, getPresignedUploadUrl, resolvePublicUrl, getFileStream } from '../lib/storage.js';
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

    async proxyImage(key: string) {
        if (!key) {
            throw AppError.badRequest('Missing file key');
        }

        try {
            return await getFileStream(key);
        } catch (error: any) {
            if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) {
                throw new AppError('Image not found', 404, 'IMAGE_NOT_FOUND');
            }
            throw error;
        }
    }
}

export const mediaService = new MediaService();
