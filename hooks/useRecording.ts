import { useState, useRef, useCallback } from 'react';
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
                if (onStop) onStop(blob);
            };

            recorder.onerror = (e: any) => {
                const error = new Error(e.error?.message || 'MediaRecorder error');
                setRecordingState(RecordingState.IDLE);
                if (onError) onError(error);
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
            if (onError) onError(err);
            trackError('startRecordingException', err);
        }
    }, [onStop, onError]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
            // State update happens in onstop callback
        }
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
