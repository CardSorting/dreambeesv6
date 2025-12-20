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
        } catch (error: any) {
            logger.error("Failed to transcribe audio to LRC for storyboard", { error });
            // Fallback: we still want to try generating storyboard even if Deepgram fails
            lrcContent = "[00:00.00] (Instrumental or transcription failed)";
        }

        // 2. Generate Storyboard with Multimodal Analysis
        try {
            // Clean base64 data (strip prefix if present)
            const cleanBase64 = data.includes(',') ? data.split(',')[1] : data;
            const audioFormat = mimeType?.split('/')[1] === 'mpeg' ? 'mp3' : (mimeType?.split('/')[1] || 'mp3');

            const prompt = `
            SYSTEM ROLE:
            You are a World-Class Auteur, Cinematographer, and Visual Artist. Your specialty is creating "Living Poetry"—visuals that transcend the source material to reveal the underlying soul and subtext of the music.

            CONTEXT:
            LYRICS/TIMING (LRC):
            ${lrcContent}

            DIRECTOR'S WORKFLOW:
            Phase 1: The Visual Language (Vibe Check)
            Analyze the audio and lyrics for its "Sacred Aesthetic". Define:
            - THE VISUAL ANCHOR: A single recurring motif or symbol that ties the entire video together (e.g., "Fluorescent rain in a neon desert", "Floating marble statues in a void of liquid gold").
            - MASTER PALETTE: A curated set of 3 primary colors that create a specific psychological atmosphere.
            - TEXTURE & GRAIN: Define the physical feel—tactile film grain, anamorphic flares, soft bokeh, or sharp organic textures (rust, silk, skin).

            Phase 2: High-Density Storyboarding (The Visual Beat)
            Create a storyboard using the provided LRC timestamps.
            PACING & DENSITY:
            - RAPID EVOLUTION: Change scenes frequently (every 3-6 seconds) to maintain momentum.
            - MUSICAL SYNC: Use lyrics as triggers for visual shifts.
            - VARIETY: Alternate between "Micro-Intimacy" (close-ups) and "Grand Scale" (wide, atmospheric vistas).

            SCENE DIRECTIVES:
            1. POETIC METAPHOR: Instead of literal interpretations, use visual symbols. If lyrics say "flying high", show "a feather made of burning light drifting through a thunderhead".
            2. TECHNICAL PHOTOGRAPHY: For every 'prompt', include specific camera directives: [Close-up, Wide, Anamorphic, Shallow Depth of Field, Low-Angle, Volumetric Lighting].
            3. LIFE & MOTION: Describe environmental reactivity (floating embers, drifting snow, shifting shadows) to ensure the images don't feel static.

            Phase 3: Final Output JSON Structure
            {
               "concept": {
                 "emotionalCore": "string (the deep subtext and mood)",
                 "visualMetaphor": "string (the recurring anchor motif)",
                 "palette": ["#hex", "#hex", "#hex"],
                 "setting": "string (the specific atmospheric world)"
               },
               "scenes": [
                 {
                   "time": number (seconds from [mm:ss.xx]), 
                   "description": "Narrative beat. What is happening emotionally?",
                   "prompt": "HIGH-END CINEMATIC PROMPT. Start with a camera directive (e.g., 'Medium-shot of...'). Include lighting details (e.g., 'rim-lit by dying sun'), texture (e.g., 'hyper-tactile silk'), and the style: ${styleConfig}. Focus on SOUL and DRAMA.",
                   "intensity": number (0.0 - 1.0),
                   "motion": "string (drift, breathing, jitter, dolly-in, orbit, static)"
                 }
               ]
            }

            CRITICAL DIRECTIVE:
            Reject the generic. Seek the strange, the beautiful, and the profoundly human. Every prompt must be a masterpiece of visual description. Use timestamps from the LRC content.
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

            return {
                scenes: result.scenes || result,
                concept: result.concept,
                lrc: lrcContent
            };

        } catch (e: any) {
            logger.error("Failed to generate storyboard via OpenRouter", { error: e.message || e });
            return { scenes: [], lrc: lrcContent };
        }
    }
}

export const aiService = new AiService();
