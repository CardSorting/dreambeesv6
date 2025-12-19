import { useState, useRef, useCallback } from 'react';
import { RecorderState, Scene } from '../types';
import { trackError, trackAction } from '../utils/observability';

import { useAuth } from './useAuth';

interface UseAudioRecorderProps {
    audioRef: React.RefObject<HTMLAudioElement>;
    visualizerRef: React.RefObject<any>; // Using any for now as Ref type is in App
    audioContextRef: React.MutableRefObject<AudioContext | null>;
    sourceNodeRef: React.MutableRefObject<MediaElementAudioSourceNode | null>;
    initAudioSystem: () => void;
    // Additional context needed for creating the project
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
    const [recorderState, setRecorderState] = useState<RecorderState>(RecorderState.IDLE);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);

    const startRecording = async () => {
        if (!audioRef.current || !visualizerRef.current) return;
        setRecorderState(RecorderState.RECORDING);
        trackAction('startRecording');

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

            // Prefer VP9, fallback to VP8 or H264 if needed
            const options = { mimeType: 'video/webm;codecs=vp9' };
            if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                // Fallback
                console.warn("VP9 not supported, falling back to default");
                delete (options as any).mimeType;
            }

            const recorder = new MediaRecorder(canvasStream, options);
            const chunks: Blob[] = [];
            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunks.push(e.data);
            };

            recorder.onstop = async () => {
                setRecorderState(RecorderState.PROCESSING);
                const blob = new Blob(chunks, { type: 'video/webm' });

                // 1. Download locally (backup)
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `dreambees_${Date.now()}.webm`;
                a.click();

                trackAction('recordingCompleted', { size: blob.size });

                // 2. Upload and Persist
                if (user?.uid && projectData) {
                    try {
                        const token = await user.getIdToken();

                        // Convert blob to base64
                        const reader = new FileReader();
                        reader.readAsDataURL(blob);
                        reader.onloadend = async () => {
                            const result = reader.result as string;
                            const base64data = result.split(',')[1];

                            try {
                                // Upload Video
                                const uploadRes = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'}/upload-media`, {
                                    method: 'POST',
                                    headers: {
                                        'Content-Type': 'application/json',
                                        'Authorization': `Bearer ${token}`
                                    },
                                    body: JSON.stringify({
                                        videoBase64: base64data,
                                        mimeType: 'video/webm'
                                    })
                                });

                                if (!uploadRes.ok) throw new Error('Video upload failed');
                                const { url: videoUrl } = await uploadRes.json();

                                // Create Project
                                const projectRes = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'}/projects`, {
                                    method: 'POST',
                                    headers: {
                                        'Content-Type': 'application/json',
                                        'Authorization': `Bearer ${token}`
                                    },
                                    body: JSON.stringify({
                                        userId: user.uid,
                                        name: `Video ${new Date().toLocaleDateString()}`,
                                        videoUrl,
                                        style: projectData.style,
                                        aspectRatio: projectData.aspectRatio,
                                        duration: projectData.duration,
                                        lrcContent: projectData.lrcContent,
                                        scenes: projectData.scenes
                                    })
                                });

                                if (!projectRes.ok) throw new Error('Project creation failed');
                                const project = await projectRes.json();
                                trackAction('projectSaved', { projectId: project.id });

                            } catch (e: any) {
                                console.error('Failed to save project:', e);
                                setErrorMsg("Video saved locally, but upload failed: " + e.message);
                                trackError('projectSaveFailed', e);
                            }
                        };
                    } catch (e: any) {
                        console.error('Failed to prepare upload:', e);
                    }
                }

                setRecorderState(RecorderState.COMPLETED);
                setTimeout(() => setRecorderState(RecorderState.IDLE), 3000);
            };

            mediaRecorderRef.current = recorder;

            // Reset audio to start
            audioRef.current.currentTime = 0;
            recorder.start();
            audioRef.current.play();

        } catch (err: any) {
            console.error(err);
            trackError('recordingError', err);
            setErrorMsg("Recording Error: " + err.message);
            setRecorderState(RecorderState.IDLE);
        }
    };

    const finishRecording = useCallback(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
            mediaRecorderRef.current.stop();
            audioRef.current?.pause();
            trackAction('finishRecording');
        }
    }, [audioRef]);

    return {
        recorderState,
        setRecorderState, // Exposed if needed
        startRecording,
        finishRecording,
        errorMsg,
        setErrorMsg
    };
};
