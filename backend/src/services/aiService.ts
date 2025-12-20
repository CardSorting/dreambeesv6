import { GoogleGenAI } from "@google/genai";
import { STYLE_CINEMATOGRAPHY } from '../config/styles.js';
import { uploadFileToStorage, generateDeterministicKey, checkFileExists, resolvePublicUrl, STORAGE_PATHS } from '../lib/storage.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../lib/logger.js';
import { InMemoryQueue } from '../lib/QueueService.js';

class AiService {
    private ai: any;
    private imageQueue: InMemoryQueue<{ prompt: string; ratio: string; requestId?: string }>;
    private isQuotaExhausted = false;

    constructor() {
        const apiKey = process.env.API_KEY;
        if (!apiKey) {
            throw new Error("API Key not found in environment variables");
        }
        this.ai = new GoogleGenAI({ apiKey });

        this.imageQueue = new InMemoryQueue(async (task) => {
            try {
                await this.generateImage(task.prompt, task.requestId, task.ratio);
            } catch (error: any) {
                if (error.statusCode === 429) {
                    logger.warn("Stopping background queue due to quota exhaustion", { requestId: task.requestId });
                    this.isQuotaExhausted = true;
                    this.imageQueue.pause();
                    this.imageQueue.clear();
                }
            }
        }, { concurrency: 2 });
    }

    private async fetchAudioAsBase64(url: string): Promise<string> {
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Failed to fetch audio: ${response.statusText}`);
            const buffer = await response.arrayBuffer();
            return Buffer.from(buffer).toString('base64');
        } catch (error: any) {
            throw AppError.badRequest(`Audio fetch failed: ${error.message}`);
        }
    }

    async generateImage(prompt: string, requestId?: string, aspectRatio?: string) {
        if (this.isQuotaExhausted) {
            throw new AppError("AI quota exhausted for today. Please try again tomorrow.", 429, "QUOTA_EXHAUSTED");
        }
        logger.info("AiService.generateImage called", { requestId, data: { aspectRatio, prompt } });
        // Validate aspect ratio against supported values
        const validRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
        const ratio = (aspectRatio && validRatios.includes(aspectRatio)) ? aspectRatio : "16:9";

        // Deterministic caching key
        const cacheKey = generateDeterministicKey(STORAGE_PATHS.CACHE, `${prompt}:${ratio}`, 'png');

        try {
            if (await checkFileExists(cacheKey)) {
                logger.info("Cache hit for image", { requestId, data: { cacheKey } });
                return resolvePublicUrl(cacheKey);
            }
        } catch (e) {
            logger.warn("Cache check failed, proceeding with generation", { requestId, error: e });
        }

        try {
            const response = await this.ai.models.generateContent({
                model: 'gemini-3-pro-image-preview',
                contents: `Generate a music video shot. Style: ${prompt}. Cinematic composition, 8k, detailed.`,
                config: {
                    imageConfig: {
                        aspectRatio: ratio
                    }
                }
            });

            for (const part of response.candidates?.[0]?.content?.parts || []) {
                if (part.inlineData?.data) {
                    const base64Data = part.inlineData.data;
                    try {
                        if (process.env.B2_BUCKET) {
                            return await uploadFileToStorage(base64Data, 'image/png', STORAGE_PATHS.CACHE, cacheKey);
                        }
                    } catch (e) {
                        logger.error("Storage upload failed, falling back to data URI", { requestId, error: e });
                    }
                    return `data:image/png;base64,${base64Data}`;
                }
            }
        } catch (error: any) {
            if (error.status === 'RESOURCE_EXHAUSTED' || error.message?.includes('429') || error.statusCode === 429) {
                this.isQuotaExhausted = true;
                this.imageQueue.pause();
                this.imageQueue.clear();
                throw new AppError("AI quota exhausted for today. Please try again tomorrow.", 429, "QUOTA_EXHAUSTED");
            }
            throw error;
        }

        throw new AppError("No image generated", 500, "GEMINI_NO_CONTENT");
    }

    async generateLrc(audioBase64: string | null, audioUrl: string | null, mimeType: string, songDuration?: number) {
        if (this.isQuotaExhausted) {
            throw new AppError("AI quota exhausted for today. Please try again tomorrow.", 429, "QUOTA_EXHAUSTED");
        }
        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio data is required");

        const response = await this.ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                { text: `Transcribe lyrics and format as LRC [mm:ss.xx]. Ensure timestamps are strictly synchronized with the audio vocals. Return ONLY the raw LRC content, no markdown.` },
                {
                    inlineData: {
                        mimeType: mimeType || 'audio/mp3',
                        data: data
                    }
                }
            ]
        });

        let text = response.candidates?.[0]?.content?.parts?.[0]?.text || "";
        return text.replace(/```lrc/g, '').replace(/```/g, '').trim();
    }

    async generateStoryboard(audioBase64: string | null, audioUrl: string | null, mimeType: string, style: string, genre: string, aspectRatio?: string) {
        if (this.isQuotaExhausted) {
            throw new AppError("AI quota exhausted for today. Please try again tomorrow.", 429, "QUOTA_EXHAUSTED");
        }
        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio is required");

        const styleConfig = STYLE_CINEMATOGRAPHY[style] || STYLE_CINEMATOGRAPHY["Cinematic"];

        const response = await this.ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                { text: `DIRECTOR PROMPT: Style=${style}, Genre=${genre}, Specs=${styleConfig}. Return JSON array of scenes with fields: time (number), description (string), prompt (string).` },
                {
                    inlineData: {
                        mimeType: mimeType || 'audio/mp3',
                        data: data
                    }
                }
            ],
            config: {
                responseMimeType: "application/json"
            }
        });

        try {
            const text = response.candidates?.[0]?.content?.parts?.[0]?.text;
            const scenes = JSON.parse(text || "[]");

            // World-Class Optimization: Background Pre-generation
            if (Array.isArray(scenes) && !this.isQuotaExhausted) {
                scenes.forEach((scene: any) => {
                    if (scene.prompt) {
                        this.imageQueue.add({
                            prompt: scene.prompt,
                            ratio: aspectRatio || '16:9',
                            requestId: `bg-pregen-${Date.now()}`
                        });
                    }
                });
            }

            return scenes;
        } catch (e) {
            logger.error("Failed to parse storyboard JSON", { error: e });
            return [];
        }
    }
}

export const aiService = new AiService();
