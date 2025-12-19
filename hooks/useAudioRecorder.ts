import React, { useRef, useEffect, useState } from 'react';
import { RecorderState } from '../types';
import { useRecording, RecordingState } from './useRecording';
import { useProjectSave } from './useProjectSave';
import { useAuth } from './useAuth';
import { Scene } from '../types';


interface UseAudioRecorderProps {
    audioRef: React.RefObject<HTMLAudioElement>;
    visualizerRef: React.RefObject<any>;
    audioContextRef: React.MutableRefObject<AudioContext | null>;
    sourceNodeRef: React.MutableRefObject<MediaElementAudioSourceNode | null>;
    initAudioSystem: () => void;
    projectData?: {
        scenes: Scene[];
        lrcContent: string;
        style: string;
        aspectRatio: '16:9' | '9:16';
        duration: number;
    };
}

export const useAudioRecorder = ({
    audioRef,
    visualizerRef,
    audioContextRef,
    sourceNodeRef,
    initAudioSystem,
    projectData
}: UseAudioRecorderProps) => {
    const { user } = useAuth();

    // Derived state mapping
    const mapRecordingState = (state: RecordingState, isSaving: boolean): RecorderState => {
        if (isSaving) return RecorderState.PROCESSING;
        switch (state) {
            case RecordingState.RECORDING: return RecorderState.RECORDING;
            case RecordingState.STOPPED: return RecorderState.COMPLETED; // Temporarily completed before upload starts? 
            // Actually, the flow is: Recording -> Stopped (Blob avail) -> Uploading (Processing) -> Completed
            // So we'll handle this logic in the callbacks.
            default: return RecorderState.IDLE;
        }
    };

    // We keep a local "composite" state for the UI because the sub-hooks have their own states
    const [uiState, setUiState] = useState<RecorderState>(RecorderState.IDLE);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const { saveProject, isSaving, saveError } = useProjectSave();

    const handleRecordingStop = async (blob: Blob) => {
        console.log('[useAudioRecorder] handleRecordingStop called. Blob size:', blob.size);
        setUiState(RecorderState.PROCESSING);

        // 1. Download Backup (keep existing behavior)
        try {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `dreambees_${Date.now()}.webm`;
            a.click();
            console.log('[useAudioRecorder] Local backup initiated');
        } catch (e) {
            console.warn("[useAudioRecorder] Failed to download local backup", e);
        }

        console.log('[useAudioRecorder] Checking upload conditions:', {
            hasUser: !!user?.uid,
            userId: user?.uid,
            hasProjectData: !!projectData,
            projectDataDetails: projectData ? {
                duration: projectData.duration,
                scenesCount: projectData.scenes?.length
            } : 'missing'
        });

        // 2. Upload & Save
        if (user?.uid && projectData) {
            console.log('[useAudioRecorder] Starting upload flow...');
            try {
                await saveProject({
                    userId: user.uid,
                    blob,
                    mimeType: blob.type,
                    projectData
                });
                console.log('[useAudioRecorder] Upload flow completed successfully');
                setUiState(RecorderState.COMPLETED);
                setTimeout(() => setUiState(RecorderState.IDLE), 3000);
            } catch (e: any) {
                console.error('[useAudioRecorder] Upload failed in handleRecordingStop:', e);
                setErrorMsg(e.message);
                setUiState(RecorderState.IDLE);
            }
        } else {
            console.warn('[useAudioRecorder] Skipping upload: Missing user or projectData details', {
                userMissing: !user?.uid,
                dataMissing: !projectData
            });
            // If no user/project data, just finish
            setUiState(RecorderState.COMPLETED);
            setTimeout(() => setUiState(RecorderState.IDLE), 3000);
        }
    };

    const handleRecordingError = (err: Error) => {
        setErrorMsg("Recording Error: " + err.message);
        setUiState(RecorderState.IDLE);
    };

    const { startRecording: startMediaRecording, stopRecording: stopMediaRecording, recordingState } = useRecording({
        onError: handleRecordingError
    });

    // Sync UI state for IDLE/RECORDING
    useEffect(() => {
        if (recordingState === RecordingState.RECORDING) {
            setUiState(RecorderState.RECORDING);
        }
    }, [recordingState]);


    const startRecording = async () => {
        if (!audioRef.current || !visualizerRef.current) return;
        setErrorMsg(null);

        try {
            const canvas = visualizerRef.current.getCanvas();
            if (!canvas) throw new Error("Canvas missing");

            if (!audioContextRef.current) initAudioSystem();
            const ctx = audioContextRef.current!;
            if (ctx.state === 'suspended') await ctx.resume();

            const dest = ctx.createMediaStreamDestination();
            if (sourceNodeRef.current) sourceNodeRef.current.connect(dest);

            const canvasStream = canvas.captureStream(30);
            const audioTrack = dest.stream.getAudioTracks()[0];
            if (audioTrack) canvasStream.addTrack(audioTrack);

            // Start the actual recording
            startMediaRecording(canvasStream, 'video/webm;codecs=vp9');

            // Start audio playback
            audioRef.current.currentTime = 0;
            audioRef.current.play();

        } catch (err: any) {
            handleRecordingError(err);
        }
    };

    const finishRecording = async () => {
        try {
            audioRef.current?.pause();
            setUiState(RecorderState.PROCESSING);

            // Await the blob from the recorder
            const blob = await stopMediaRecording();

            // Now proceed with upload flow linearly
            // (We reuse handleRecordingStop as it encapsulates the upload logic nicely)
            await handleRecordingStop(blob);

        } catch (err: any) {
            console.error('[useAudioRecorder] Finish/Stop failed:', err);
            handleRecordingError(err);
        }
    };

    const retryState = () => {
        setUiState(RecorderState.IDLE);
        setErrorMsg(null);
    }

    return {
        recorderState: uiState,
        setRecorderState: setUiState, // Backwards compat if needed, though simpler not to expose
        startRecording,
        finishRecording,
        errorMsg: errorMsg || saveError,
        setErrorMsg
    };
};


