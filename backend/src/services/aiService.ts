import { OpenRouter } from "@openrouter/sdk";
import { STYLE_CINEMATOGRAPHY } from '../config/styles.js';
import { falService } from './falService.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../lib/logger.js';
import { InMemoryQueue } from '../lib/QueueService.js';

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
            const { audioBase64, audioUrl, mimeType, style, genre, aspectRatio, songDuration } = task.data;
            try {
                const result = await this.processStoryboardGeneration(audioBase64, audioUrl, mimeType, style, genre, aspectRatio, songDuration);
                task.resolve(result);
            } catch (error) {
                task.reject(error);
            }
        }, { concurrency: 2 }); // Limit concurrent rigorous AI tasks

        // 3. LRC Queue (Request-Response)
        this.lrcQueue = new InMemoryQueue(async (task) => {
            const { audioBase64, audioUrl, mimeType, songDuration } = task.data;
            try {
                const result = await this.generateLrcInternal(audioBase64, audioUrl, mimeType, songDuration);
                task.resolve(result);
            } catch (error) {
                task.reject(error);
            }
        }, { concurrency: 3 });
    }

    private async generateLrcInternal(audioBase64: string | null, audioUrl: string | null, mimeType: string, songDuration?: number): Promise<string> {
        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio data is required");

        const cleanBase64 = data.includes(',') ? data.split(',')[1] : data;
        const audioFormat = mimeType?.split('/')[1] === 'mpeg' ? 'mp3' : (mimeType?.split('/')[1] || 'mp3');

        try {
            const stream = await this.openrouter.chat.send({
                model: "google/gemini-3-flash-preview",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `
                                TASK: Generate a professional, high-precision LRC (Lyric) file for the provided audio.
                                
                                CONTEXT:
                                ${songDuration ? `TOTAL SONG DURATION: ${songDuration} seconds.` : ''}
                                
                                DIRECTIVES:
                                1. FORMAT: Strictly use standard LRC format: [mm:ss.xx] Lyric text.
                                2. PRECISION: Use sub-second precision (.xx) for all timestamps. TIMING IS CRITICAL.
                                3. INSTRUMENTAL BREAKS: If there is a vocal gap longer than 5 seconds, you MUST insert a line: [mm:ss.xx] [Instrumental].
                                4. STRUCTURE: 
                                   - Break lines based on natural phrasing and musical breath. 
                                   - Maximum 7-10 words per line for optimal display readability.
                                5. COMPLETENESS: Capture all audible lyrics, including backing vocals in parentheses: (backings).
                                6. ENDING: The final timestamp should closely match the end of the last vocal line.
                                
                                OUTPUT: Return ONLY the raw LRC content lines. No prose, no markdown code blocks, no preamble.
                                `
                            },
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
                stream: true
            });

            let fullContent = "";
            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content;
                if (content) fullContent += content;
            }

            // --- Post-Processing & Optimization ---
            // 1. Filter lines to only those matching the LRC pattern [mm:ss.xx]
            const lrcLineRegex = /^\[\d{2,}:\d{2}\.\d{2}\].*$/;
            let lines = fullContent
                .split('\n')
                .map(line => line.trim())
                .filter(line => lrcLineRegex.test(line));

            // 2. Chronological Sorting (Safety against LLM jitter)
            lines.sort((a, b) => {
                const timeA = a.match(/\[(\d{2,}):(\d{2})\.(\d{2})\]/);
                const timeB = b.match(/\[(\d{2,}):(\d{2})\.(\d{2})\]/);
                if (!timeA || !timeB) return 0;

                const secondsA = parseInt(timeA[1]) * 60 + parseInt(timeA[2]) + parseInt(timeA[3]) / 100;
                const secondsB = parseInt(timeB[1]) * 60 + parseInt(timeB[2]) + parseInt(timeB[3]) / 100;
                return secondsA - secondsB;
            });

            // 3. Deduplication (Ensures no identical timestamps)
            const uniqueLines = lines.filter((line, index, self) => {
                const timestamp = line.substring(0, 10);
                return index === self.findIndex(l => l.substring(0, 10) === timestamp);
            });

            return uniqueLines.join('\n');

        } catch (error: any) {
            logger.error("OpenRouter LRC generation failed", { error });
            throw AppError.internal("Failed to generate lyrics transcript");
        }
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
    async generateStoryboard(audioBase64: string | null, audioUrl: string | null, mimeType: string, style: string, genre: string, aspectRatio?: string, songDuration?: number) {
        return new Promise((resolve, reject) => {
            this.storyboardQueue.add({
                data: { audioBase64, audioUrl, mimeType, style, genre, aspectRatio, songDuration },
                resolve,
                reject
            });
        });
    }

    // Internal Worker Logic for Storyboard
    private async processStoryboardGeneration(audioBase64: string | null, audioUrl: string | null, mimeType: string, style: string, genre: string, aspectRatio?: string, songDuration?: number) {
        const data = audioUrl ? await this.fetchAudioAsBase64(audioUrl) : audioBase64;
        if (!data) throw AppError.badRequest("Audio is required");

        // 1. Transcribe to LRC for timing
        let lrcContent = "";
        try {
            lrcContent = await this.generateLrcInternal(audioBase64, audioUrl, mimeType, songDuration);
        } catch (error: any) {
            logger.error("Failed to generate LRC for storyboard", { error });
            // Fallback: we still want to try generating storyboard even if LRC fails
            lrcContent = "[00:00.00] (Instrumental or transcription failed)";
        }

        // 2. Generate Storyboard with Multimodal Analysis
        try {
            // Clean base64 data (strip prefix if present)
            const cleanBase64 = data.includes(',') ? data.split(',')[1] : data;
            const audioFormat = mimeType?.split('/')[1] === 'mpeg' ? 'mp3' : (mimeType?.split('/')[1] || 'mp3');

            // Robust style matching
            const styleKey = Object.keys(STYLE_CINEMATOGRAPHY).find(
                k => k.toLowerCase() === style.toLowerCase()
            ) || "Cinematic";
            const styleConfig = STYLE_CINEMATOGRAPHY[styleKey];

            const prompt = `
            SYSTEM ROLE:
            You are a World-Class Auteur, Cinematographer, and Visual Artist. 
            
            CORE AESTHETIC DIRECTIVE:
            Your entire visual strategy MUST be grounded in the following style:
            STYLE: ${styleKey}
            DESCRIPTION: ${styleConfig}
            
            Your specialty is creating "Living Poetry"—visuals that transcend the source material to reveal the underlying soul and subtext of the music while strictly adhering to the ${styleKey} aesthetic.

            CONTEXT:
            LYRICS/TIMING (LRC):
            ${lrcContent}

            DIRECTOR'S WORKFLOW:
            Phase 1: The Visual Language (Vibe Check)
            Analyze the audio and lyrics through the lens of the ${styleKey} aesthetic. Define:
            - THE VISUAL ANCHOR: A single recurring motif or symbol that ties the entire video together (e.g., "Fluorescent rain in a neon desert", "Floating marble statues in a void of liquid gold").
            - MASTER PALETTE: A curated set of 3 primary colors that create a specific psychological atmosphere consistent with ${styleKey}.
            - TEXTURE & GRAIN: Define the physical feel—${styleConfig}.

            Phase 2: High-Density Storyboarding (The Visual Beat)
            Create a storyboard using the provided LRC timestamps.
            PACING & DENSITY:
            - **MINIMUM SCENE COUNT: Generate at least 25-45 unique scenes.**
            - **RAPID EVOLUTION**: Change scenes frequently (every 3-6 seconds).
            - **INTERPOLATION**: If lyrics are sparse, you MUST create atmospheric scenes between lyric lines to maintain the rhythm.
            - MUSICAL SYNC: Use lyrics as primary triggers, but don't limit scenes to only lyric timestamps.
            - VARIETY: Alternate between "Micro-Intimacy" (close-ups) and "Grand Scale" (wide, atmospheric vistas).

            SCENE DIRECTIVES:
            1. POETIC METAPHOR: Instead of literal interpretations, use visual symbols. If lyrics say "flying high", show "a feather made of burning light drifting through a thunderhead".
            2. TECHNICAL PHOTOGRAPHY: For every 'prompt', include specific camera directives: [Close-up, Wide, Anamorphic, Shallow Depth of Field, Low-Angle, Volumetric Lighting].
            3. LIFE & MOTION: Describe environmental reactivity (floating embers, drifting snow, shifting shadows) to ensure the images don't feel static.
            4. STYLE CONSISTENCY: Every scene prompt MUST reinforce the ${styleKey} style. Do not deviate.

            Phase 3: Final Output JSON Structure
            {
               "concept": {
                 "emotionalCore": "string (the deep subtext and mood)",
                 "visualMetaphor": "string (the recurring anchor motif)",
                 "palette": ["#hex", "#hex", "#hex"],
                 "setting": "string (the specific atmospheric world)",
                 "appliedStyle": "${styleKey}"
               },
               "scenes": [
                 {
                   "time": number (seconds from [mm:ss.xx]), 
                   "description": "Narrative beat. What is happening emotionally?",
                   "prompt": "HIGH-END CINEMATIC PROMPT. Start with a camera directive (e.g., 'Medium-shot of...'). Include lighting details, texture, and explicitly incorporate the ${styleKey} aesthetic: ${styleConfig}. Focus on SOUL and DRAMA.",
                   "intensity": number (0.0 - 1.0),
                   "motion": "string (drift, breathing, jitter, dolly-in, orbit, static)"
                 }
               ]
            }

            CRITICAL DIRECTIVE:
            **NEVER generate fewer than 25 scenes.** Reject the generic. Seek the strange, the beautiful, and the profoundly human. Every prompt must be a masterpiece of visual description. Use timestamps derived from or inspired by the LRC content.
            `;

            const stream = await this.openrouter.chat.send({
                model: "google/gemini-3-pro-preview",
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
