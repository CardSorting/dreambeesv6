import { Request, Response } from 'express';
import * as feedService from '../services/feedService.js';
import { sendSuccess, sendError } from '../utils/ApiResponse.js';

export const getFeed = async (req: Request, res: Response) => {
    try {
        const { limit, cursor, genre } = req.query as any;

        const result = await feedService.getFeedVideos({
            limit: parseInt(limit) || 10,
            cursor,
            genre
        });
        sendSuccess(res, result);
    } catch (error: any) {
        console.error('Error fetching feed:', error);
        sendError(res, error.errorCode || 'FEED_FETCH_FAILED', error.message);
    }
};

export const trackView = async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params;
        await feedService.incrementViewCount(videoId);
        sendSuccess(res, { success: true });
    } catch (error: any) {
        console.error('Error tracking view:', error);
        sendError(res, error.errorCode || 'VIEW_TRACKING_FAILED', error.message);
    }
};
