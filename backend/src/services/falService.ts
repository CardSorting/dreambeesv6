import { fal } from "@fal-ai/client";
import { logger } from '../lib/logger.js';
import { AppError } from '../utils/AppError.js';
import { storage } from '../lib/firebase.js'; // Use admin storage
import { createHash } from 'crypto';

interface ImageSize {
    width: number;
    height: number;
}

type FalImageSizeInput = "square_hd" | "square" | "portrait_4_3" | "portrait_16_9" | "landscape_4_3" | "landscape_16_9";

const RATIO_TO_FAL_SIZE: Record<string, FalImageSizeInput> = {
    "16:9": "landscape_16_9",
    "9:16": "portrait_16_9",
    "1:1": "square_hd",
    "4:3": "landscape_4_3",
    "3:4": "portrait_4_3"
};

const STORAGE_PATHS = {
    CACHE: 'generated/cache'
};

interface FalImageResponse {
    images: Array<{
        url: string;
        width: number;
        height: number;
        content_type: string;
    }>;
    prompt: string;
}

export class FalService {
    constructor() {
        if (!process.env.FAL_KEY) {
            logger.warn("FAL_KEY not set. Image generation will fail.");
        }
        fal.config({
            credentials: process.env.FAL_KEY
        });
    }

    private getDimensions(aspectRatio: string = "9:16"): FalImageSizeInput {
        // If the input is already a valid Fal size enum, return it
        const validValues = Object.values(RATIO_TO_FAL_SIZE);
        if (validValues.includes(aspectRatio as FalImageSizeInput)) {
            return aspectRatio as FalImageSizeInput;
        }
        // Otherwise, try to map from "16:9" style, or default to portrait_16_9
        return RATIO_TO_FAL_SIZE[aspectRatio] || "portrait_16_9";
    }

    private generateDeterministicKey(prefix: string, content: string, extension: string): string {
        const hash = createHash('sha256').update(content).digest('hex');
        return `${prefix}/${hash}.${extension}`;
    }

    private async uploadToFirebase(buffer: Buffer, key: string, contentType: string): Promise<string> {
        const bucket = storage.bucket();
        const file = bucket.file(key);

        logger.info("Uploading image to Firebase Storage", { data: { key, contentType, bucket: bucket.name } });

        await file.save(buffer, {
            contentType,
            metadata: {
                cacheControl: 'public, max-age=31536000',
                metadata: {
                    generatedBy: 'FalService',
                    model: 'GPT-Image-1.5'
                }
            },
            resumable: false
        });

        // Ensure the file is publically accessible. 
        // Note: Default buckets in Cloud Run/Firebase might have fine-grained access control.
        try {
            await file.makePublic();
        } catch (e) {
            logger.warn("Could not make file public, requesting signed URL or default public path", { error: e });
        }

        // Standard GCS public URL format
        return `https://storage.googleapis.com/${bucket.name}/${encodeURIComponent(key)}`;
    }

    private async checkFileExists(key: string): Promise<string | null> {
        try {
            const bucket = storage.bucket();
            const file = bucket.file(key);
            const [exists] = await file.exists();
            if (exists) {
                return `https://storage.googleapis.com/${bucket.name}/${encodeURIComponent(key)}`;
            }
        } catch (e) {
            logger.error("Error checking file existence in Storage", { error: e, data: { key } });
        }
        return null;
    }

    async generateImage(prompt: string, requestId?: string, aspectRatio: string = "9:16", imageUrls?: string[]): Promise<string> {
        if (!process.env.FAL_KEY) {
            logger.error("FAL_KEY is missing in backend environment variables");
            throw new AppError("Backend configuration error: FAL_KEY missing", 500, "CONFIG_ERROR");
        }

        const imageSize = this.getDimensions(aspectRatio);
        const isEdit = imageUrls && imageUrls.length > 0;
        // Use Z-Image Turbo for generation, stay on GPT-Image 1.5 for edits if needed (Z-Image Turbo is text-to-image)
        const modelId = isEdit ? "fal-ai/gpt-image-1.5/edit" : "fal-ai/z-image/turbo";

        // Include model and params in cache key for integrity
        const cacheInput = `${modelId}:${prompt}:${aspectRatio}:${imageUrls?.sort().join(',') || ''}`;
        const cacheKey = this.generateDeterministicKey(STORAGE_PATHS.CACHE, cacheInput, 'png');

        try {
            const cachedUrl = await this.checkFileExists(cacheKey);
            if (cachedUrl) {
                logger.info("Cache hit for image (Fal)", { requestId, data: { cacheKey, modelId } });
                return cachedUrl;
            }
        } catch (e) {
            logger.warn("Cache check failed", { error: e });
        }

        try {
            const startTime = performance.now();
            let queueStartTime = startTime;

            logger.info(`Submitting Fal AI request (${modelId})`, {
                requestId,
                data: { prompt, imageSize, modelId, hasImages: !!imageUrls?.length }
            });

            let input: any;

            if (isEdit) {
                input = {
                    prompt: prompt,
                    image_size: "landscape_16_9", // Edit model might need specific format, keeping safeguard
                    // ... specific params for edit model if different
                    image_urls: imageUrls,
                    input_fidelity: "high"
                };
            } else {
                // Z-Image Turbo Input Schema
                input = {
                    prompt: prompt,
                    image_size: imageSize,
                    num_inference_steps: 8,
                    seed: Math.floor(Math.random() * 1000000), // Optional, explicitly random
                    sync_mode: false,
                    num_images: 1,
                    enable_safety_checker: true,
                    output_format: "png"
                };
            }

            const falPromise = fal.subscribe(modelId, {
                input,
                logs: true,
                onQueueUpdate: (update) => {
                    if (update.status === "IN_PROGRESS") {
                        const queueDuration = performance.now() - queueStartTime;
                        logger.debug("Fal generation in progress", {
                            requestId,
                            data: {
                                logs: update.logs,
                                queueWaitMs: Math.round(queueDuration)
                            }
                        });
                    } else if (update.status === "IN_QUEUE") {
                        logger.info("Fal generation queued", { requestId, data: { position: update.queue_position } });
                    }
                }
            });

            // Add timeout to prevent hanging requests
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error("Fal AI generation timed out after 60s")), 60000)
            );

            const result = await Promise.race([falPromise, timeoutPromise]) as any;

            const totalDuration = performance.now() - startTime;
            const data = result.data as any;

            if (data.images && data.images.length > 0) {
                const image = data.images[0];
                const dataUrl = image.url;
                const contentType = image.content_type || 'image/png';

                logger.info("Fal AI generation complete", {
                    requestId,
                    data: {
                        totalDurationMs: Math.round(totalDuration),
                        falRequestId: result.requestId,
                        width: image.width,
                        height: image.height,
                        // metrics: data.metrics // Some models include inference metrics in data
                    }
                });

                let buffer: Buffer | null = null;
                if (dataUrl.startsWith('data:image/')) {
                    const base64Data = dataUrl.split(',')[1];
                    buffer = Buffer.from(base64Data, 'base64');
                } else {
                    // Optimized fetch with simple retry for robustness
                    let retries = 2;
                    let lastError;
                    while (retries > 0) {
                        try {
                            const response = await fetch(dataUrl);
                            if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                            buffer = Buffer.from(await response.arrayBuffer());
                            lastError = null;
                            break;
                        } catch (e: any) {
                            lastError = e;
                            retries--;
                            if (retries > 0) {
                                logger.warn(`Retry fetching image from Fal (${retries} left)`, { requestId, error: e.message });
                                await new Promise(r => setTimeout(r, 1000));
                            }
                        }
                    }
                    if (lastError) throw lastError;
                }

                if (!buffer) throw new Error("Image buffer extraction failed");

                // Cache in Firebase
                try {
                    return await this.uploadToFirebase(buffer, cacheKey, contentType);
                } catch (e) {
                    logger.error("Failed to upload to Firebase", { error: e });
                    return dataUrl; // Fallback to original URL
                }
            } else {
                logger.error("Fal AI response missing images", { data: { result } });
                throw new Error("No images returned from Fal AI");
            }

        } catch (error: any) {
            // detailed logging for debugging
            logger.error("Fal AI generation failed", {
                requestId,
                error: error,
                data: {
                    details: error.body || error.response
                }
            });

            // Re-throw as AppError to preserve status codes if it's already one, otherwise wrap
            if (error instanceof AppError) throw error;
            throw new AppError(`Image generation failed: ${error.message}`, 500, "IMAGE_GEN_FAILED");
        }
    }
}

export const falService = new FalService();

