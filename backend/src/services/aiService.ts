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
                model: "google/gemini-2.5-flash",
                messages: [
                    {
                        role: "system",
                        content: "You are an expert Audio-to-LRC Transcription Engineer specializing in millisecond-perfect karaoke synchronization."
                    },
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `
                                TASK: Generate a broadcast-quality, high-precision Enhanced LRC file for the provided audio.
                                
                                CONTEXT:
                                ${songDuration ? `AUDIO DURATION: ${songDuration} seconds.` : ''}
                                
                                ARCHITECTURAL RULES:
                                1. FORMAT: Every line must strictly follow: [mm:ss.xx] Lyric text.
                                2. ENHANCED WORD-LEVEL TIMING: Use <mm:ss.xx> tags BEFORE EVERY INDIVIDUAL WORD (including the first word of the line).
                                   Syntax: [mm:ss.xx] <mm:ss.xx> Word1 <mm:ss.xx> Word2 <mm:ss.xx> Word3
                                   Example: [00:12.45] <00:12.45> Hello <00:12.80> world <00:13.10> from <00:13.30> Gemini
                                3. SYLLABIC PRECISION: Place the tag at the exact moment the first phoneme of the word is audible. If a word is held (melisma), ensure the timing reflects the start of the word.
                                4. PHRASING:
                                   - Break lines based on musical breath and phrasing.
                                   - Keep lines concise (max 8 words).
                                   - Avoid splitting a single sentence across many lines unless there is a significant pause.
                                5. NON-VOCAL CONTENT:
                                   - For instrumental breaks > 4 seconds, insert: [mm:ss.xx] [Instrumental Break]
                                   - For background vocals, use parentheses: (Yeah, baby)
                                6. TOTAL ACCURACY: Catch every "mhm", "yeah", and backing ad-lib. Use correct capitalization and punctuation for readability.
                                
                                OUTPUT: Return ONLY the raw LRC content. No markdown, no commentary.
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
                temperature: 0,
                stream: true
            });

            let fullContent = "";
            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content;
                if (content) fullContent += content;
            }

            // 1. Extract valid LRC lines
            const lrcLineRegex = /^\[\d{2,}:\d{2}\.\d{2}\].*$/;
            let lines = fullContent
                .split('\n')
                .map(line => line.trim())
                .filter(line => lrcLineRegex.test(line));

            // 2. Intelligent Sorting & Sanitization
            // Sort by the primary timestamp [mm:ss.xx]
            lines.sort((a, b) => {
                const parseTime = (s: string) => {
                    const m = s.match(/\[(\d{2,}):(\d{2})\.(\d{2})\]/);
                    if (!m) return 0;
                    return parseInt(m[1]) * 60 + parseInt(m[2]) + parseInt(m[3]) / 100;
                };
                return parseTime(a) - parseTime(b);
            });

            // 3. Smart Deduplication
            // Only remove lines if they have EXACTLY the same timestamp AND content
            // (Preserves simultaneous backing vocals if they have different text)
            const uniqueLines = lines.filter((line, index, self) =>
                index === self.findIndex(l => l === line)
            );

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
    async generateImage(prompt: string, requestId?: string, aspectRatio?: string, imageUrls?: string[]) {
        try {
            return await falService.generateImage(prompt, requestId, aspectRatio, imageUrls);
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
            You are a World-Class Auteur, Cinematic Director, and Visual Strategist. 
            
            CORE AESTHETIC DIRECTIVE:
            Your entire visual strategy MUST be grounded in the following style:
            STYLE: ${styleKey}
            DESCRIPTION: ${styleConfig}
            
            Your specialty is creating "Living Poetry"—visuals that transcend the source material to reveal the underlying soul and subtext of the music while strictly adhering to the ${styleKey} aesthetic.

            THE DIRECTOR'S VISION (Subject Consistency):
            Before generating scenes, define a recurring "Visual Protagonist" or "Central Anchor" (e.g., A girl with glass hair, a lone lighthouse in a sea of stars, a mechanical butterfly). This subject MUST appear or be referenced in at least 60% of the scenes to ensure narrative cohesion.

            CONTEXT:
            LYRICS/TIMING (LRC):
            ${lrcContent}

            DIRECTOR'S WORKFLOW:
            Phase 1: The Visual Language (Vibe Check)
            Analyze the audio and lyrics through the lens of ${styleKey}. Define:
            - THE VISUAL ANCHOR: The recurring motif mentioned above.
            - MASTER PALETTE: 3-5 primary hex colors aligned with ${styleKey} and the emotional arc.
            - LIGHTING STRATEGY: Define how light evolves (e.g., "Cold morning mist during verses, warm volcanic glow during chorus").

            Phase 2: High-Density Storyboarding (The Visual Beat)
            Create a storyboard using the LRC timestamps.
            
            CINEMATIC CHOREOGRAPHY & SEAMLESS FLOW:
            - VISUAL CONTINUITY: Ensure each scene flows logically into the next. Avoid random jumps. Use the "Visual Anchor" to thread scenes together.
            - TRANSITIONS: Choose transitions based on musical energy *and* visual linkage:
                - High Energy/Chorus: Hard cuts, Whip-pans, Glitch-cuts.
                - Low Energy/Verse: Slow dissolves, Match-cuts, Fade-ins.
                - FLOW: If Scene A ends with a close-up of an eye, Scene B should start with a reflection in that eye or a similar circular motif (Match-cut).
            - LIGHTING TEMPERATURE: Every scene must have specific lighting (e.g., "Backlit silhouette", "Glow-from-below", "Dappled sunlight").
            - CAMERA MOTION: Use aggressive directives [Dolly-in, Orbit-left, Tilt-up, Handheld-jitter, Static-wide].

            SCENE DIRECTIVES:
            1. POETIC METAPHOR: Instead of literal interpretations, use visual symbols.
            2. TECHNICAL PHOTOGRAPHY: Include [Lenses, Depth of Field, Volumetric Lighting].
            3. LIFE & MOTION: Ensure environmental reactivity (shifting shadows, liquid motion).
            4. STYLE CONSISTENCY: Every prompt must be a masterpiece of ${styleKey} description.

            Phase 3: Final Output JSON Structure
            {
               "concept": {
                 "emotionalCore": "string (the deep subtext and mood)",
                 "visualMetaphor": "string (the recurring anchor motif)",
                 "palette": ["#hex", "#hex", "#hex", "#hex"],
                 "setting": "string (the specific atmospheric world)",
                 "appliedStyle": "${styleKey}",
                 "lightingStrategy": "string"
               },
               "scenes": [
                 {
                   "time": number, 
                   "description": "Narrative beat.",
                   "prompt": "HIGH-END CINEMATIC PROMPT. Include camera, lighting, and explicit ${styleKey} keywords.",
                   "intensity": number (0.0 - 1.0),
                   "motion": "string",
                   "transition": "string (Hard cut, Dissolve, Whip-pan, etc.)",
                   "lighting": "string (Golden hour, Neon-glow, etc.)"
                 }
               ]
            }

            CRITICAL DIRECTIVE:
            **NEVER generate fewer than 25 scenes.** If lyrics are sparse, you MUST create atmospheric bridge scenes. Every scene must feel like a frame from a multi-million dollar production.
            `;

            const stream = await this.openrouter.chat.send({
                model: "google/gemini-2.5-flash",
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

            const jsonMatch = fullContent.match(/\{[\s\S]*\}/);

            if (!jsonMatch) {
                logger.error("No JSON found in response", { data: { fullContent } });
                // Attempt to rescue partial JSON or fallback
                if (fullContent.includes('{')) {
                    // Try to find the first '{' and blindly hope it's the start
                    const validStart = fullContent.indexOf('{');
                    const possibleJson = fullContent.substring(validStart);
                    try {
                        // Try parsing just to check
                        JSON.parse(possibleJson);
                        // If success?
                    } catch (e) {
                        // ignore
                    }
                }
                throw new Error("Invalid AI response: No JSON found");
            }

            const cleanJson = jsonMatch[0];
            let result;
            try {
                result = JSON.parse(cleanJson);
            } catch (e) {
                logger.error("Failed to parse extracted JSON", { data: { cleanJson } });
                throw new Error("Invalid AI response: Malformed JSON");
            }
            const scenes = result.scenes || result; // Handle both direct array and object-wrapped

            // Background Pre-generation
            if (Array.isArray(scenes)) {
                scenes.forEach((scene: any, idx: number) => {
                    if (scene.prompt) {
                        this.imageQueue.add({
                            prompt: scene.prompt,
                            ratio: aspectRatio || '9:16',
                            requestId: `bg-pregen-${Date.now()}-${idx}`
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
