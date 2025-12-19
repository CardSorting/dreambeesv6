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

    async proxyImage(key: string, width?: number, height?: number): Promise<ProxyImageResult> {
        if (!key) {
            throw AppError.badRequest('Missing file key');
        }

        // 1. Create a dimension-aware cache key
        const cacheKey = (width || height) ? `${key}:${width || 'auto'}x${height || 'auto'}` : key;

        // 2. Check LRU Cache
        const cached = this.imageCache.get(cacheKey);
        if (cached) {
            logger.info('Image proxy cache hit', { data: { cacheKey } });
            return {
                ...cached,
                stream: Readable.from(cached.buffer)
            };
        }

        const startTime = Date.now();
        try {
            // Fetch original from B2 if not in cache (or if we need to resize a new version)
            const result = await getFileStream(key);

            // Convert stream to buffer
            const chunks: any[] = [];
            const stream = result.stream as any;

            return new Promise((resolve, reject) => {
                stream.on('data', (chunk: any) => chunks.push(chunk));
                stream.on('error', (err: any) => reject(err));
                stream.on('end', async () => {
                    let buffer = Buffer.concat(chunks);
                    let finalContentType = result.contentType;

                    // 3. Dynamic Resizing with sharp
                    if (width || height) {
                        try {
                            const { default: sharp } = await import('sharp');
                            buffer = await sharp(buffer)
                                .resize(width, height, { fit: 'cover', position: 'center' })
                                .toBuffer() as any;
                        } catch (sharpError) {
                            logger.warn('Sharp resizing failed, serving original', { error: sharpError });
                        }
                    }

                    const cachedData: CachedImage = {
                        buffer: buffer as any,
                        contentType: finalContentType,
                        contentLength: buffer.length,
                        cacheControl: result.cacheControl
                    };

                    this.imageCache.set(cacheKey, cachedData);

                    logger.info('Image proxy successful', {
                        data: {
                            key: cacheKey,
                            originalKey: key,
                            duration: Date.now() - startTime,
                            size: buffer.length,
                            resized: !!(width || height)
                        }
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
