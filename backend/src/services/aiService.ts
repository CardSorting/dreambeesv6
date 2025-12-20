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
    private isQuotaExhausted = false;

    constructor() {
        const apiKey = process.env.OPENROUTER_API_KEY || process.env.API_KEY;

        if (!process.env.OPENROUTER_API_KEY && !process.env.API_KEY) {
            logger.warn("OpenRouter API Key not found. AI features may fail.");
        }

        this.openrouter = new OpenRouter({
            apiKey: apiKey
        });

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
        // Fallback or explicit check for quota if needed, keeping structure similar to before
        if (this.isQuotaExhausted) {
            // Logic to handle quota exhaustion if relevant for the image service
        }

        try {
            return await falService.generateImage(prompt, requestId, aspectRatio);
        } catch (error: any) {
            throw error;
        }
    }

    async generateLrc(audioBase64: string | null, audioUrl: string | null, mimeType: string, songDuration?: number) {
        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio data is required");

        // Use Deepgram for LRC
        return await deepgramService.transcribeToLrc(data, mimeType || 'audio/mp3');
    }

    async generateStoryboard(audioBase64: string | null, audioUrl: string | null, mimeType: string, style: string, genre: string, aspectRatio?: string) {
        if (this.isQuotaExhausted) {
            // Optional logic
        }

        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio is required");

        const styleConfig = STYLE_CINEMATOGRAPHY[style] || STYLE_CINEMATOGRAPHY["Cinematic"];

        // 1. Transcribe audio to text first
        let transcript = "";
        try {
            transcript = await deepgramService.transcribe(data, mimeType || 'audio/mp3');
        } catch (error) {
            logger.error("Failed to transcribe audio for storyboard", { error });
            throw new AppError("Failed to transcribe audio for context.", 500);
        }

        // 2. Generate Storyboard using OpenRouter (Text-based)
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

            // Stream the response using @openrouter/sdk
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

            // Cleanup markdown if present
            const cleanJson = fullContent.replace(/```json/g, '').replace(/```/g, '').trim();
            const scenes = JSON.parse(cleanJson);

            // World-Class Optimization: Background Pre-generation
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
