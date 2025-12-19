import { Response } from 'express';

export interface SuccessResponse<T> {
    success: true;
    data: T;
}

export interface ErrorResponse {
    success: false;
    error: string;
    message?: string;
}

export const sendSuccess = <T>(res: Response, data: T, status: number = 200) => {
    return res.status(status).json({
        success: true,
        data
    });
};

export const sendError = (res: Response, error: string, message?: string, status: number = 500) => {
    return res.status(status).json({
        success: false,
        error,
        message
    });
};
