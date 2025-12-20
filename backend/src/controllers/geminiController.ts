import { Response } from 'express';
import { logger } from '../lib/logger.js';
import { RequestWithId } from '../middleware/requestLogger.js';
import { aiService } from '../services/aiService.js';
import { sendSuccess, sendError } from '../utils/ApiResponse.js';

export const generateImage = async (req: RequestWithId, res: Response) => {
    const requestId = req.id;
    try {
        const { prompt, aspectRatio, imageUrls } = req.body;
        if (!prompt) return sendError(res, "BAD_REQUEST", "Prompt is required", 400);

        logger.info('Generating image', { requestId, data: { prompt, aspectRatio, hasImages: !!imageUrls?.length } });
        const imageUrl = await aiService.generateImage(prompt, requestId, aspectRatio, imageUrls);

        sendSuccess(res, { imageUrl });
    } catch (error: any) {
        logger.error("Image generation error", { requestId, error });
        sendError(res, error.errorCode || 'IMAGE_GEN_FAILED', error.message);
    }
};

export const generateLrc = async (req: RequestWithId, res: Response) => {
    const requestId = req.id;
    try {
        const { audioBase64, audioUrl, mimeType, songDuration } = req.body;
        logger.info('Generating LRC', { requestId, data: { hasUrl: !!audioUrl } });

        const lrc = await aiService.generateLrc(audioBase64, audioUrl, mimeType, songDuration);
        sendSuccess(res, { lrc });
    } catch (error: any) {
        logger.error("LRC generation error", { requestId, error });
        sendError(res, error.errorCode || 'LRC_GEN_FAILED', error.message);
    }
};

export const generateStoryboard = async (req: RequestWithId, res: Response) => {
    const requestId = req.id;
    try {
        const { audioBase64, audioUrl, mimeType, style, genre, aspectRatio } = req.body;
        logger.info('Generating storyboard', { requestId, data: { style, genre, aspectRatio } });

        const { scenes, lrc, concept } = await aiService.generateStoryboard(audioBase64, audioUrl, mimeType, style, genre, aspectRatio) as any;
        sendSuccess(res, { scenes, lrc, concept });
    } catch (error: any) {
        logger.error("Storyboard generation error", { requestId, error });
        sendError(res, error.errorCode || 'STORYBOARD_GEN_FAILED', error.message);
    }
};

