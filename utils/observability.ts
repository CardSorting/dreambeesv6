
export const trackAction = (name: string, data?: any) => console.log(`[Action] ${name}`, data);
export const trackError = (name: string, data?: any) => console.error(`[Error] ${name}`, data);
export const trackApi = (name: string, duration?: number) => console.log(`[API] ${name} ${duration ? duration + 'ms' : ''}`);
export const trackPerformance = (name: string, duration: number) => console.log(`[Perf] ${name}: ${duration}ms`);

export const trackMedia = (name: string, status: 'success' | 'error' | 'start', duration?: number, data?: any) => {
    const statusIcon = status === 'success' ? '✅' : status === 'error' ? '❌' : '⏳';
    console.log(`[Media] ${statusIcon} ${name} ${duration ? `(${duration.toFixed(0)}ms)` : ''}`, data);
};

export const logger = {
    trackEvent: trackAction,
    trackError: trackError,
    trackApi: trackApi,
    trackPerformance: trackPerformance,
    trackMedia: trackMedia
};
