export enum LogLevel {
    INFO = 'INFO',
    WARN = 'WARN',
    ERROR = 'ERROR',
    DEBUG = 'DEBUG'
}

interface LogEntry {
    timestamp: string;
    level: LogLevel;
    message: string;
    requestId?: string;
    data?: any;
    error?: {
        message: string;
        stack?: string;
        code?: string;
    };
}

class Logger {
    private static instance: Logger;

    private constructor() { }

    public static getInstance(): Logger {
        if (!Logger.instance) {
            Logger.instance = new Logger();
        }
        return Logger.instance;
    }

    private log(level: LogLevel, message: string, context: { requestId?: string; data?: any; error?: any } = {}) {
        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            message,
            requestId: context.requestId,
            data: context.data,
        };

        if (context.error) {
            entry.error = {
                message: context.error.message || String(context.error),
                stack: context.error.stack,
                code: context.error.code
            };
        }

        const logString = process.env.NODE_ENV === 'production'
            ? JSON.stringify(entry)
            : `[${entry.timestamp}] ${level}${entry.requestId ? ` [${entry.requestId}]` : ''}: ${message} ${entry.data ? JSON.stringify(entry.data) : ''}`;

        if (level === LogLevel.ERROR) {
            console.error(logString);
        } else if (level === LogLevel.WARN) {
            console.warn(logString);
        } else {
            console.log(logString);
        }
    }

    public info(message: string, context?: { requestId?: string; data?: any }) {
        this.log(LogLevel.INFO, message, context);
    }

    public warn(message: string, context?: { requestId?: string; data?: any; error?: any }) {
        this.log(LogLevel.WARN, message, context);
    }

    public error(message: string, context?: { requestId?: string; data?: any; error?: any }) {
        this.log(LogLevel.ERROR, message, context);
    }

    public debug(message: string, context?: { requestId?: string; data?: any }) {
        if (process.env.NODE_ENV !== 'production' || process.env.DEBUG === 'true') {
            this.log(LogLevel.DEBUG, message, context);
        }
    }
}

export const logger = Logger.getInstance();
