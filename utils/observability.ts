type EventType = 'action' | 'api' | 'system' | 'error' | 'performance';

interface LogEvent {
    type: EventType;
    name: string;
    data?: any;
    timestamp: number;
}

class Observability {
    private static instance: Observability;
    private logs: LogEvent[] = [];
    private listeners: ((event: LogEvent) => void)[] = [];

    private constructor() { }

    public static getInstance(): Observability {
        if (!Observability.instance) {
            Observability.instance = new Observability();
        }
        return Observability.instance;
    }

    public log(type: EventType, name: string, data?: any) {
        const event: LogEvent = {
            type,
            name,
            data,
            timestamp: Date.now()
        };

        this.logs.push(event);
        this.notify(event);

        // In dev, also log to console with colors
        if ((import.meta as any).env?.DEV) {
            let color = '#3b82f6'; // blue
            if (type === 'error') color = '#ef4444'; // red
            if (type === 'performance') color = '#eab308'; // yellow
            if (type === 'api') color = '#10b981'; // green

            console.groupCollapsed(`%cOBSERVABILITY [${type.toUpperCase()}] ${name}`, `color: ${color}; font-weight: bold;`);
            console.log('Data:', data);
            console.log('Time:', new Date(event.timestamp).toISOString());
            console.groupEnd();
        }
    }

    public subscribe(listener: (event: LogEvent) => void) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    private notify(event: LogEvent) {
        this.listeners.forEach(l => l(event));
    }

    public getLogs() {
        return this.logs;
    }
}

export const logger = Observability.getInstance();

export const trackAction = (actionName: string, details?: any) => {
    logger.log('action', actionName, details);
};

export const trackError = (errorName: string, error: any) => {
    logger.log('error', errorName, { message: error.message, stack: error.stack, ...error });
};

export const trackApi = (endpoint: string, status: 'start' | 'success' | 'error', details?: any) => {
    logger.log('api', endpoint, { status, ...details });
};

export const trackPerformance = (metricName: string, durationMs: number) => {
    logger.log('performance', metricName, { durationMs });
};
