
import { createClient } from "@deepgram/sdk";
import { AppError } from "../utils/AppError.js";
import { convertDeepgramToLrc } from "../utils/lrcUtils.js";
import { logger } from "../lib/logger.js";
import fs from 'fs';

class DeepgramService {
    private deepgram: any;

    constructor() {
        const apiKey = process.env.DEEPGRAM_API_KEY;
        if (!apiKey) {
            logger.warn("DEEPGRAM_API_KEY is missing. LRC generation will fail.");
        } else {
            this.deepgram = createClient(apiKey);
        }
    }

    async transcribeToLrc(audioBase64: string, mimetype: string): Promise<string> {
        if (!this.deepgram) {
            throw new AppError("Deepgram service is not configured (missing API Key).", 500);
        }

        try {
            const buffer = Buffer.from(audioBase64, 'base64');

            // Send to Deepgram
            const { result, error } = await this.deepgram.listen.prerecorded.transcribeFile(
                buffer,
                {
                    mimetype,
                    model: "nova-2", // High accuracy model, usually good for general audio
                    smart_format: true,
                    utterances: true, // Critical for LRC line breaking
                    punctuate: true,
                }
            );

            if (error) {
                logger.error("Deepgram API Error", error);
                throw new Error("Deepgram transcription failed");
            }

            return convertDeepgramToLrc(result);

        } catch (err: any) {
            logger.error("Error in DeepgramService", err);
            throw new AppError(`LRC Generation failed: ${err.message}`, 500);
        }
    }

    async transcribe(audioBase64: string, mimetype: string): Promise<string> {
        if (!this.deepgram) {
            throw new AppError("Deepgram service is not configured (missing API Key).", 500);
        }

        try {
            const buffer = Buffer.from(audioBase64, 'base64');
            const { result, error } = await this.deepgram.listen.prerecorded.transcribeFile(
                buffer,
                {
                    mimetype,
                    model: "nova-2",
                    smart_format: true,
                    punctuate: true,
                }
            );

            if (error) throw new Error("Deepgram transcription failed");

            return result.results?.channels[0]?.alternatives[0]?.transcript || "";
        } catch (err: any) {
            logger.error("Error in DeepgramService transcribe", err);
            throw new AppError(`Transcription failed: ${err.message}`, 500);
        }
    }
}

export const deepgramService = new DeepgramService();
