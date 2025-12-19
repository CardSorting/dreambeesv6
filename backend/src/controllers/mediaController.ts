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

export const getUploadUrl = async (req: Request, res: Response) => {
    try {
        const result = await mediaService.getUploadUrl(req.body);
        sendSuccess(res, result);
    } catch (error: any) {
        console.error('Failed to get upload URL:', error);
        sendError(res, error.errorCode || 'UPLOAD_URL_FAILED', error.message, error.statusCode || 500);
    }
};

export const uploadMediaProxy = async (req: Request, res: Response) => {
    try {
        if (!req.file) {
            sendError(res, 'NO_FILE', 'No file provided', 400);
            return;
        }

        // B2StorageEngine has already uploaded the file and set req.file.path to the public URL.
        // We just return it.
        const publicUrl = req.file.path;

        sendSuccess(res, { publicUrl });
    } catch (error: any) {
        console.error('Proxy upload failed:', error);
        sendError(res, error.errorCode || 'UPLOAD_FAILED', error.message, error.statusCode || 500);
    }
};

export const proxyImage = async (req: Request, res: Response) => {
    try {
        const key = req.query.key as string;
        const width = req.query.w ? parseInt(req.query.w as string) : undefined;
        const height = req.query.h ? parseInt(req.query.h as string) : undefined;

        const result = await mediaService.proxyImage(key, width, height);

        if (result.contentType) {
            res.setHeader('Content-Type', result.contentType);
        }
        if (result.contentLength) {
            res.setHeader('Content-Length', result.contentLength);
        }
        if (result.cacheControl) {
            res.setHeader('Cache-Control', result.cacheControl);
        }

        // Standard S3 response Body is a stream in the SDK V3
        if (result.stream) {
            (result.stream as any).pipe(res);
        } else {
            sendError(res, 'STREAM_ERROR', 'Failed to initialize stream', 500);
        }
    } catch (error: any) {
        console.error('Image proxy failed:', error);
        sendError(res, error.errorCode || 'PROXY_FAILED', error.message, error.statusCode || 500);
    }
};
