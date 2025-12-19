import { Request, Response } from 'express';
import { mediaService } from '../services/mediaService.js';
import { sendSuccess, sendError } from '../utils/ApiResponse.js';

export const uploadMedia = async (req: Request, res: Response) => {
    try {
        const result = await mediaService.uploadMedia(req.body);
        sendSuccess(res, result);
    } catch (error: any) {
        console.error('Media upload failed:', error);
        sendError(res, error.errorCode || 'UPLOAD_FAILED', error.message, error.statusCode || 500);
    }
};
