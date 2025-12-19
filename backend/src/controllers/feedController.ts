import { Request, Response } from 'express';
import * as feedService from '../services/feedService.js';

import { z, ZodError } from 'zod';

const feedQuerySchema = z.object({
    limit: z.string().optional().transform((val) => {
        const parsed = parseInt(val || '10');
        return isNaN(parsed) || parsed < 1 ? 10 : Math.min(parsed, 50);
    }),
    cursor: z.string().optional(),
    genre: z.string().optional()
});

export const getFeed = async (req: Request, res: Response) => {
    try {
        const { limit, cursor, genre } = feedQuerySchema.parse(req.query);

        const result = await feedService.getFeedVideos({
            limit,
            cursor,
            genre
        });
        res.json(result);
    } catch (error: any) {
        if (error instanceof ZodError) {
            res.status(400).json({ error: 'Invalid query parameters', details: (error as any).errors });
            return;
        }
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
