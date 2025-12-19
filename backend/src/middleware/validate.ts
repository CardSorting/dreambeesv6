import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '../utils/ApiResponse.js';

export const validate = (schema: ZodSchema) => (req: Request, res: Response, next: NextFunction) => {
    try {
        req.body = schema.parse(req.body); // Update body with parsed/transformed data
        next();
    } catch (error) {
        if (error instanceof ZodError) {
            const message = error.issues
                .map((e) => `${e.path.join('.')}: ${e.message}`)
                .join(', ');
            return sendError(res, 'VALIDATION_FAILED', message, 400);
        }
        next(error);
    }
};
