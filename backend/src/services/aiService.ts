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

        // 1. Transcribe to LRC for timing
        let lrcContent = "";
        try {
            lrcContent = await deepgramService.transcribeToLrc(data, mimeType || 'audio/mp3');
        } catch (error) {
            logger.error("Failed to transcribe audio to LRC for storyboard", { error });
            throw new AppError("Failed to transcribe audio for context.", 500);
        }

        // 2. Generate Storyboard with Multimodal Analysis
        try {
            // Clean base64 data (strip prefix if present)
            const cleanBase64 = data.includes(',') ? data.split(',')[1] : data;
            const audioFormat = mimeType?.split('/')[1] === 'mpeg' ? 'mp3' : (mimeType?.split('/')[1] || 'mp3');

            const prompt = `
            SYSTEM ROLE:
            You are a Visionary Auteur and Cinematographer. Your goal is to capture the SOUL and SUBTEXT of this music. You don't just illustrate lyrics; you create VISUAL POETRY and SYMBOLIC NARRATIVES.

            DIRECTOR'S WORKFLOW:
            Phase 1: The Emotional Core
            Identify the deep emotional frequency of this song. Define:
            - VISUAL METAPHOR: A recurring symbolic image (e.g., "A bird made of glass", "A city drowning in slow-motion ink").
            - TACTILE STYLE: Focus on organic imperfections—film grain, dust motes, soft light leaks, and high-quality textures (worn wood, damp velvet, human skin).
            - DEPTH STRATEGY: Every scene must have LAYERED composition (Foreground framing, Midground subject, Atmospheric background).

            Phase 2: Soulful Storytelling
            Create a storyboard using LRC timestamps.
            DIRECTIVES FOR DEPTH & LIFE:
            1. SYMBOLISM OVER LITERALISM: If lyrics mention "heartbreak", don't show a broken heart; show "a single wilting flower in a desert of salt".
            2. HUMANITY & INTIMACY: Focus on micro-moments—a trembling lip, a reflection in a raindrop, hands touching a rough wall. 
            3. ORGANIC MOVEMENT: Describe "hand-held" jitter, slow-drifting particles, and natural light shifts to make the images feel "lived-in".

            Phase 3: Final Output JSON Structure
            {
               "concept": {
                 "emotionalCore": "string (the subtext found in audio/lyrics)",
                 "visualMetaphor": "string (the recurring symbol)",
                 "palette": ["#hex", "#hex", "#hex"],
                 "setting": "string (a deep, atmospheric world description)"
               },
               "scenes": [
                 {
                   "time": number (seconds from [mm:ss.xx]), 
                   "description": "Cinematic and soulful description. Include foreground/midground/background details.",
                   "prompt": "EVOCATIVE prompt. Include terms like 'tactile texture', 'organic film grain', 'cinematic depth of field', and '${styleConfig}'. Focus on MOOD and SOUL.",
                   "intensity": number (0.0 - 1.0),
                   "motion": "string (subtle-drift, breathing-camera, hand-held-jitter, slow-dolly-in, orbital-float, static-depth)"
                 }
               ]
            }

            CRITICAL DIRECTIVE:
            Give these visuals BONES and HEART. Avoid digital perfection. Seek the beauty in the imperfect, the symbolic, and the deeply human.
            `;

            const stream = await this.openrouter.chat.send({
                model: "google/gemini-3-flash-preview",
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: prompt },
                            {
                                type: "input_audio",
                                inputAudio: {
                                    data: cleanBase64,
                                    format: audioFormat as any
                                }
                            }
                        ]
                    }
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
            const result = JSON.parse(cleanJson);
            const scenes = result.scenes || result; // Handle both direct array and object-wrapped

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

            return result; // Return the full object including concept

        } catch (e: any) {
            logger.error("Failed to generate storyboard via OpenRouter", { error: e.message || e });
            return [];
        }
    }
}

export const aiService = new AiService();
