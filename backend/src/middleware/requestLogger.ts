import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../lib/logger.js';

export interface RequestWithId extends Request {
    id?: string;
}

export const requestLogger = (req: RequestWithId, res: Response, next: NextFunction) => {
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    req.id = requestId;
    res.setHeader('X-Request-ID', requestId);

    const startTime = Date.now();

    logger.info(`Incoming ${req.method} ${req.url}`, {
        requestId,
        data: {
            ip: req.ip,
            userAgent: req.get('user-agent'),
        }
    });

    res.on('finish', () => {
        const duration = Date.now() - startTime;
        logger.info(`${req.method} ${req.url} completed`, {
            requestId,
            data: {
                statusCode: res.statusCode,
                durationMs: duration
            }
        });
    });

    next();
};
