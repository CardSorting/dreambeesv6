import { useState, useRef, useCallback, useEffect } from 'react';
import { trackError, trackAction } from '../utils/observability';

export enum RecordingState {
    IDLE = 'idle',
    RECORDING = 'recording',
    PAUSED = 'paused',
    STOPPED = 'stopped'
}

interface UseRecordingProps {
    onStop?: (blob: Blob) => void;
    onError?: (error: Error) => void;
}

export const useRecording = ({ onStop, onError }: UseRecordingProps = {}) => {
    const [recordingState, setRecordingState] = useState<RecordingState>(RecordingState.IDLE);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    // Resolver for async stopRecording
    const stopPromiseResolvers = useRef<{ resolve: (b: Blob) => void, reject: (e: Error) => void } | null>(null);

    // Use refs for callbacks to avoid stale closures in the MediaRecorder event listeners
    const onStopRef = useRef(onStop);
    const onErrorRef = useRef(onError);

    // Update refs whenever props change
    useEffect(() => {
        onStopRef.current = onStop;
        onErrorRef.current = onError;
    }, [onStop, onError]);

    const startRecording = useCallback((stream: MediaStream, mimeType: string = 'video/webm;codecs=vp9') => {
        try {
            // Validate mimeType support
            let options = { mimeType };
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                console.warn(`MimeType ${mimeType} not supported, falling back.`);
                // Try common fallbacks
                if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) {
                    options = { mimeType: 'video/webm;codecs=vp8' };
                } else if (MediaRecorder.isTypeSupported('video/webm')) {
                    options = { mimeType: 'video/webm' };
                } else {
                    delete (options as any).mimeType; // Let browser defaults take over
                }
            }

            const recorder = new MediaRecorder(stream, options);
            chunksRef.current = [];

            recorder.ondataavailable = (e) => {
                console.log('Recorder data available:', e.data.size);
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            recorder.onstop = () => {
                console.log('Recorder stopped. Chunks:', chunksRef.current.length);
                const blob = new Blob(chunksRef.current, { type: options.mimeType || 'video/webm' });
                console.log('Final Blob size:', blob.size);
                setRecordingState(RecordingState.STOPPED);

                // Call the latest onStop callback from ref (legacy/event support)
                if (onStopRef.current) {
                    onStopRef.current(blob);
                }

                // Resolve any pending promise
                if (stopPromiseResolvers.current) {
                    stopPromiseResolvers.current.resolve(blob);
                    stopPromiseResolvers.current = null;
                }
            };

            recorder.onerror = (e: any) => {
                const error = new Error(e.error?.message || 'MediaRecorder error');
                setRecordingState(RecordingState.IDLE);

                // Call the latest onError callback from ref
                if (onErrorRef.current) {
                    onErrorRef.current(error);
                }

                // Reject pending promise
                if (stopPromiseResolvers.current) {
                    stopPromiseResolvers.current.reject(error);
                    stopPromiseResolvers.current = null;
                }

                trackError('recordingError', error);
            };

            console.log('Starting recorder with stream:', stream.id, 'Active:', stream.active);
            stream.getTracks().forEach(t => console.log('Track:', t.kind, t.label, t.readyState));

            mediaRecorderRef.current = recorder;
            recorder.start(1000); // 1s timeslices
            setRecordingState(RecordingState.RECORDING);
            trackAction('startRecording');

        } catch (err: any) {
            console.error('Failed to start recording:', err);
            setRecordingState(RecordingState.IDLE);
            if (onErrorRef.current) onErrorRef.current(err);
            trackError('startRecordingException', err);
        }
    }, []); // Empty dependency array because we use refs for everything that changes

    const stopRecording = useCallback((): Promise<Blob> => {
        return new Promise((resolve, reject) => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                stopPromiseResolvers.current = { resolve, reject };
                mediaRecorderRef.current.stop();
            } else {
                // Try to resolve with existing chunks if any, or reject
                if (chunksRef.current.length > 0) {
                    const blob = new Blob(chunksRef.current, { type: 'video/webm' }); // Fallback type
                    resolve(blob);
                } else {
                    reject(new Error('Recorder not recording and no data'));
                }
            }
        });
    }, []);

    const resetRecording = useCallback(() => {
        chunksRef.current = [];
        setRecordingState(RecordingState.IDLE);
    }, []);

    return {
        recordingState,
        startRecording,
        stopRecording,
        resetRecording
    };
};
