import { OpenRouter } from "@openrouter/sdk";
import { STYLE_CINEMATOGRAPHY } from '../config/styles.js';
import { falService } from './falService.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../lib/logger.js';
import { InMemoryQueue } from '../lib/QueueService.js';
import { deepgramService } from './deepgramService.js';

class AiService {
    private openrouter: OpenRouter;
    private imageQueue: InMemoryQueue<{ prompt: string; ratio: string; requestId?: string }>;
    private storyboardQueue: InMemoryQueue<{
        data: any;
        resolve: (value: any) => void;
        reject: (reason?: any) => void;
    }>;
    private lrcQueue: InMemoryQueue<{
        data: any;
        resolve: (value: any) => void;
        reject: (reason?: any) => void;
    }>;

    constructor() {
        const apiKey = process.env.OPENROUTER_API_KEY || process.env.API_KEY;

        if (!process.env.OPENROUTER_API_KEY && !process.env.API_KEY) {
            logger.warn("OpenRouter API Key not found. AI features may fail.");
        }

        this.openrouter = new OpenRouter({
            apiKey: apiKey
        });

        // 1. Image Generation Queue (Background - Fire & Forget)
        this.imageQueue = new InMemoryQueue(async (task) => {
            await this.generateImage(task.prompt, task.requestId, task.ratio);
        }, { concurrency: 2 });

        this.imageQueue.on('taskCompleted', (id) => {
            logger.info("Background image pre-generation completed", { data: { taskId: id } });
        });

        this.imageQueue.on('taskFailed', (id, error) => {
            logger.error("Background image pre-generation failed", { error, data: { taskId: id } });
        });

        // 2. Storyboard Queue (Request-Response)
        this.storyboardQueue = new InMemoryQueue(async (task) => {
            const { audioBase64, audioUrl, mimeType, style, genre, aspectRatio } = task.data;
            try {
                const result = await this.processStoryboardGeneration(audioBase64, audioUrl, mimeType, style, genre, aspectRatio);
                task.resolve(result);
            } catch (error) {
                task.reject(error);
            }
        }, { concurrency: 2 }); // Limit concurrent rigorous AI tasks

        // 3. LRC Queue (Request-Response)
        this.lrcQueue = new InMemoryQueue(async (task) => {
            const { audioBase64, audioUrl, mimeType } = task.data;
            try {
                const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
                if (!data) throw AppError.badRequest("Audio data is required");
                const result = await deepgramService.transcribeToLrc(data, mimeType || 'audio/mp3');
                task.resolve(result);
            } catch (error) {
                task.reject(error);
            }
        }, { concurrency: 3 });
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

    // Direct image call (used by queue)
    async generateImage(prompt: string, requestId?: string, aspectRatio?: string) {
        try {
            return await falService.generateImage(prompt, requestId, aspectRatio);
        } catch (error: any) {
            throw error;
        }
    }

    // Public method - wraps queue
    async generateLrc(audioBase64: string | null, audioUrl: string | null, mimeType: string, songDuration?: number) {
        return new Promise((resolve, reject) => {
            this.lrcQueue.add({
                data: { audioBase64, audioUrl, mimeType, songDuration },
                resolve,
                reject
            });
        });
    }

    // Public method - wraps queue
    async generateStoryboard(audioBase64: string | null, audioUrl: string | null, mimeType: string, style: string, genre: string, aspectRatio?: string) {
        return new Promise((resolve, reject) => {
            this.storyboardQueue.add({
                data: { audioBase64, audioUrl, mimeType, style, genre, aspectRatio },
                resolve,
                reject
            });
        });
    }

    // Internal Worker Logic for Storyboard
    private async processStoryboardGeneration(audioBase64: string | null, audioUrl: string | null, mimeType: string, style: string, genre: string, aspectRatio?: string) {
        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio is required");

        const styleConfig = STYLE_CINEMATOGRAPHY[style] || STYLE_CINEMATOGRAPHY["Cinematic"];

        // 1. Transcribe
        let transcript = "";
        try {
            transcript = await deepgramService.transcribe(data, mimeType || 'audio/mp3');
        } catch (error) {
            logger.error("Failed to transcribe audio for storyboard", { error });
            throw new AppError("Failed to transcribe audio for context.", 500);
        }

        // 2. Generate Storyboard
        try {
            const prompt = `
            DIRECTOR PROMPT:
            Style: ${style}
            Genre: ${genre}
            Cinematography Specs: ${styleConfig}

            Audio Transcript:
            "${transcript}"

            Instructions:
            Create a music video storyboard based on the lyrics/transcript above.
            Return ONLY a raw JSON array (no markdown code blocks) of scenes. 
            Each scene object must have:
            - time (number): approximate start time in seconds
            - description (string): detailed visual description of the scene
            - prompt (string): a high-quality image generation prompt for the scene matching the style

            The output must be a valid JSON array.
            `;

            const stream = await this.openrouter.chat.send({
                model: "xiaomi/mimo-v2-flash:free",
                messages: [
                    { role: "user", content: prompt }
                ],
                stream: true,
                streamOptions: {
                    includeUsage: true
                }
            });

            let fullContent = "";

            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content;
                if (content) {
                    fullContent += content;
                }
            }

            const cleanJson = fullContent.replace(/```json/g, '').replace(/```/g, '').trim();
            const scenes = JSON.parse(cleanJson);

            // Background Pre-generation
            if (Array.isArray(scenes)) {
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

        } catch (e: any) {
            logger.error("Failed to generate storyboard via OpenRouter", { error: e.message || e });
            return [];
        }
    }
}

export const aiService = new AiService();
