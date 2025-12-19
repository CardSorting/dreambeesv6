export class AppError extends Error {
    public readonly statusCode: number;
    public readonly errorCode: string;
    public readonly isOperational: boolean;

    constructor(message: string, statusCode: number = 500, errorCode: string = 'INTERNAL_SERVER_ERROR', isOperational: boolean = true) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = isOperational;

        Object.setPrototypeOf(this, AppError.prototype);
        Error.captureStackTrace(this, this.constructor);
    }

    static badRequest(message: string, errorCode: string = 'BAD_REQUEST') {
        return new AppError(message, 400, errorCode);
    }

    static unauthorized(message: string = 'Unauthorized', errorCode: string = 'UNAUTHORIZED') {
        return new AppError(message, 401, errorCode);
    }

    static forbidden(message: string = 'Forbidden', errorCode: string = 'FORBIDDEN') {
        return new AppError(message, 403, errorCode);
    }

    static notFound(message: string = 'Resource not found', errorCode: string = 'NOT_FOUND') {
        return new AppError(message, 404, errorCode);
    }

    static internal(message: string = 'Internal server error', errorCode: string = 'INTERNAL_SERVER_ERROR') {
        return new AppError(message, 500, errorCode);
    }
}
