import { GoogleGenAI } from "@google/genai";
import { STYLE_CINEMATOGRAPHY } from '../config/styles.js';
import { falService } from './falService.js';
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
            // While FalService has its own quotas/billing, we might want to keep this check 
            // if it's based on some global app-level logic, but the flag 'isQuotaExhausted' 
            // in AiService seems tied to Gemini 429 errors. 
            // If we switch to Fal, we might not want to block on Gemini quotas.
            // However, for safety, let's reset it or ignore it for image gen if we are fully moving away.
            // But existing code sets it on 429.
            // Let's keep it for now but maybe we should decouple it later.
            // Actually, if we are NOT using Gemini for images, we shouldn't check this flag 
            // unless we want Gemini failures to block Fal usage (unlikely).
            // Let's COMMENT OUT the check for now or handle it differently.
            // throw new AppError("AI quota exhausted for today. Please try again tomorrow.", 429, "QUOTA_EXHAUSTED");
        }

        // Delegate to FalService
        try {
            return await falService.generateImage(prompt, requestId, aspectRatio);
        } catch (error: any) {
            // If Fal fails, we might want to handle it.
            // If it throws an error that looks like a quota error from Fal?
            // For now just rethrow.
            throw error;
        }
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
