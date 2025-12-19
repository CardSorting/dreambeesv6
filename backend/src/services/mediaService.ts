import { uploadFileToStorage, uploadFileToStorageStream, getPresignedUploadUrl, resolvePublicUrl, getFileStream, STORAGE_PATHS } from '../lib/storage.js';
import { AppError } from '../utils/AppError.js';
import { UploadMediaRequest, GetUploadUrlRequest } from '../schemas/mediaSchemas.js';
import { logger } from '../lib/logger.js';
import { LruCache } from '../lib/LruCache.js';
import { Readable } from 'stream';

export interface ProxyImageResult {
    contentType?: string;
    contentLength?: number;
    cacheControl?: string;
    buffer?: Buffer;
    stream: Readable;
}

interface CachedImage {
    contentType?: string;
    contentLength?: number;
    cacheControl?: string;
    buffer: Buffer;
}

export class MediaService {
    private imageCache = new LruCache<string, CachedImage>(200); // Cache up to 200 images

    async uploadMedia(data: UploadMediaRequest) {
        const base64Data = data.videoBase64 || data.audioBase64;

        if (!base64Data) {
            throw AppError.badRequest('Missing base64 data');
        }

        const type = data.mimeType;
        const folder = type.startsWith('audio') ? STORAGE_PATHS.AUDIO : STORAGE_PATHS.VIDEOS;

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

    async proxyImage(key: string): Promise<ProxyImageResult> {
        if (!key) {
            throw AppError.badRequest('Missing file key');
        }

        // 1. Check LRU Cache
        const cached = this.imageCache.get(key);
        if (cached) {
            logger.info('Image proxy cache hit', { data: { key } });
            return {
                ...cached,
                stream: Readable.from(cached.buffer)
            };
        }

        const startTime = Date.now();
        try {
            const result = await getFileStream(key);

            // 2. Convert stream to buffer for caching
            const chunks: any[] = [];
            const stream = result.stream as any;

            return new Promise((resolve, reject) => {
                stream.on('data', (chunk: any) => chunks.push(chunk));
                stream.on('error', (err: any) => reject(err));
                stream.on('end', () => {
                    const buffer = Buffer.concat(chunks);
                    const cachedData: CachedImage = {
                        buffer,
                        contentType: result.contentType,
                        contentLength: result.contentLength,
                        cacheControl: result.cacheControl
                    };

                    this.imageCache.set(key, cachedData);

                    logger.info('Image proxy successful (B2 fetch)', {
                        data: { key, duration: Date.now() - startTime, size: buffer.length }
                    });

                    resolve({
                        ...cachedData,
                        stream: Readable.from(buffer)
                    });
                });
            });

        } catch (error: any) {
            logger.error('Image proxy failed', {
                data: { key, duration: Date.now() - startTime },
                error
            });
            if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) {
                throw new AppError('Image not found', 404, 'IMAGE_NOT_FOUND');
            }
            throw error;
        }
    }
}

export const mediaService = new MediaService();
