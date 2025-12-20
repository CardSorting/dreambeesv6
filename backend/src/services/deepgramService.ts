import { createClient } from "@deepgram/sdk";
import { AppError } from "../utils/AppError.js";
import { logger } from "../lib/logger.js";

interface DeepgramWord {
    word: string;
    start: number;
    end: number;
    confidence: number;
    punctuated_word?: string;
}

interface DeepgramAlternative {
    transcript: string;
    confidence: number;
    words: DeepgramWord[];
}

export class DeepgramService {
    private deepgram: any;

    constructor() {
        const apiKey = process.env.DEEPGRAM_API_KEY;
        if (!apiKey) {
            logger.warn("DEEPGRAM_API_KEY not found. Deepgram features will fail.");
        }
        this.deepgram = createClient(apiKey || "");
    }

    async generateLrc(input: { url?: string; base64?: string; mimeType?: string; latencyOffset?: number }): Promise<string> {
        try {
            let result, error;

            if (input.url) {
                // transcription via URL (preferred for long files)
                ({ result, error } = await this.deepgram.listen.prerecorded.transcribeUrl(
                    { url: input.url },
                    {
                        model: "nova-2",
                        smart_format: true,
                        utterances: true,
                        punctuate: true,
                    }
                ));
            } else if (input.base64 && input.mimeType) {
                // fallback to base64
                const buffer = Buffer.from(input.base64, "base64");
                logger.info(`Sending ${buffer.length} bytes to Deepgram`);

                ({ result, error } = await this.deepgram.listen.prerecorded.transcribeFile(
                    buffer,
                    {
                        mimetype: input.mimeType,
                        model: "nova-2",
                        smart_format: true,
                        utterances: true,
                        punctuate: true,
                    }
                ));
            } else {
                throw new Error("Either 'url' or 'base64' + 'mimeType' must be provided");
            }

            if (error) {
                logger.error("Deepgram API error", { error });
                throw new Error(`Deepgram API error: ${error.message}`);
            }

            if (!result?.results?.channels?.[0]?.alternatives?.[0]) {
                throw new Error("No transcription results from Deepgram");
            }

            const duration = result.metadata?.duration || 0;
            logger.info(`Deepgram processed duration: ${duration}s`);

            const alternative = result.results.channels[0].alternatives[0] as DeepgramAlternative;
            return this.formatToLrc(alternative.words, input.latencyOffset || 0, duration);

        } catch (error: any) {
            logger.error("Deepgram LRC generation failed", { error });
            throw AppError.internal("Failed to generate lyrics via Deepgram");
        }
    }

    private formatToLrc(words: DeepgramWord[], latencyOffset: number, totalDuration: number = 0): string {
        if (!words || words.length === 0) return "";

        const lines: string[] = [];
        let currentLineWords: DeepgramWord[] = [];
        let lastEndTime = 0;

        const INST_INTERVAL = 15.0; // Interval for instrumental tags

        // 1. Intro Check
        if (words[0].start > 10.0) {
            // Insert tags every 15s until vocals start
            for (let t = 0; t < words[0].start - 5.0; t += INST_INTERVAL) {
                // Determine tag name based on context (Intro vs Instrumental)
                // Storyboard AI treats them similarly but precise labeling helps debugging
                lines.push(`[${this.formatTimestamp(t, 0)}] (Instrumental)`);
            }
        }

        // Configuration for grouping words into lines
        const GAP_THRESHOLD = 0.5;
        const MAX_CHARS_PER_LINE = 50;

        for (const word of words) {
            const timeSinceLast = word.start - lastEndTime;

            // 2. Mid-Song Gap Check
            if (timeSinceLast > 15.0 && lastEndTime > 0) {
                // Flush current line first
                if (currentLineWords.length > 0) {
                    lines.push(this.formatOneLine(currentLineWords, latencyOffset));
                    currentLineWords = [];
                }
                // Insert instrumental tags in the gap
                for (let t = lastEndTime + 2.0; t < word.start - 5.0; t += INST_INTERVAL) {
                    lines.push(`[${this.formatTimestamp(t, 0)}] (Instrumental)`);
                }
            }

            const currentLineLength = currentLineWords.reduce((sum, w) => sum + (w.punctuated_word || w.word).length + 1, 0);

            // Check if we should start a new line
            const shouldBreak =
                (currentLineWords.length > 0 && timeSinceLast > GAP_THRESHOLD) ||
                (currentLineLength > MAX_CHARS_PER_LINE && [".", "?", "!"].some(p => currentLineWords[currentLineWords.length - 1].punctuated_word?.endsWith(p)));

            if (shouldBreak) {
                lines.push(this.formatOneLine(currentLineWords, latencyOffset));
                currentLineWords = [];
            }

            currentLineWords.push(word);
            lastEndTime = word.end;
        }

        // Flush remaining words
        if (currentLineWords.length > 0) {
            lines.push(this.formatOneLine(currentLineWords, latencyOffset));
        }

        // 3. Outro Check
        if (totalDuration > 0 && (totalDuration - lastEndTime) > 15.0) {
            for (let t = lastEndTime + 2.0; t < totalDuration - 2.0; t += INST_INTERVAL) {
                lines.push(`[${this.formatTimestamp(t, 0)}] (Instrumental)`);
            }
        }

        return lines.join("\n");
    }

    private formatOneLine(words: DeepgramWord[], latencyOffset: number): string {
        if (words.length === 0) return "";

        // Line timestamp matches the first word's start
        const lineStart = this.formatTimestamp(words[0].start, latencyOffset);

        // Build the line content with <mm:ss.xx> tags before each word
        let lineContent = "";

        for (let i = 0; i < words.length; i++) {
            const w = words[i];
            const wordStart = this.formatTimestamp(w.start, latencyOffset);
            const text = w.punctuated_word || w.word;

            // Add space before subsequent tags for cleaner parsing/readability
            const prefix = i > 0 ? " " : "";
            lineContent += `${prefix}<${wordStart}> ${text}`;

            // Check for gap before next word
            if (i < words.length - 1) {
                const nextWord = words[i + 1];
                const gap = nextWord.start - w.end;

                // If explicit gap > 0.3s, mark the end of this current word
                // so the karaoke wipe stops instead of dragging to next word
                if (gap > 0.3) {
                    const gapTime = this.formatTimestamp(w.end, latencyOffset);
                    lineContent += ` <${gapTime}>`;
                }
            } else {
                // End of line - helpful to close the last word?
                // Usually next line start handles it, but maybe useful.
                // Let's stick to inter-word gaps for now to fix the "drag" effect.
            }
        }

        return `[${lineStart}] ${lineContent.trim()}`;
    }

    private formatTimestamp(seconds: number, offset: number): string {
        // Apply offset and clamp to 0
        // Add epsilon to handle floating point precision (e.g. 4.0 - 0.2 = 3.8)
        const adjusted = Math.max(0, seconds + offset + 0.00001);

        const mm = Math.floor(adjusted / 60).toString().padStart(2, "0");
        const ss = Math.floor(adjusted % 60).toString().padStart(2, "0");
        const xx = Math.floor((adjusted % 1) * 100).toString().padStart(2, "0"); // Hundredths
        return `${mm}:${ss}.${xx}`;
    }
}

export const deepgramService = new DeepgramService();
