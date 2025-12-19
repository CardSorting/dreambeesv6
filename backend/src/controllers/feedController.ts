import { Request, Response } from 'express';
import * as feedService from '../services/feedService.js';

export const getFeed = async (req: Request, res: Response) => {
    try {
        const { limit, cursor, genre } = req.query;
        const result = await feedService.getFeedVideos({
            limit: limit ? parseInt(limit as string) : 10,
            cursor: cursor as string,
            genre: genre as string
        });
        res.json(result);
    } catch (error: any) {
        console.error('Error fetching feed:', error);
        res.status(500).json({ error: error.message });
    }
};

export const trackView = async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params;
        await feedService.incrementViewCount(videoId);
        res.json({ success: true });
    } catch (error: any) {
        console.error('Error tracking view:', error);
        res.status(500).json({ error: error.message });
    }
};
