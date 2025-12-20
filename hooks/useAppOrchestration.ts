import { useCallback, useEffect, useRef, useState } from 'react';
import { useProject } from '../contexts/ProjectContext';
import { useAudioRecorder } from './useAudioRecorder';
import { useMediaProcessing } from './useMediaProcessing';
import { useObservability } from './useObservability';
import { RecorderState } from '../types';
import { VisualizerHandle } from '../components/VisualizerCanvas';

export const useAppOrchestration = () => {
    const { trackAction } = useObservability();
    const {
        scenes, setScenes,
        lrcContent, setLrcContent,
        selectedStyle,
        selectedGenre,
        aspectRatio,
        duration, setDuration,
        setCurrentTime,
        setIsPlaying,
        setCurrentStep,
        volume,
        audioFile, setAudioFile,
        audioSrc, setAudioSrc,
        hasApiKey, setHasApiKey,
        concept, setConcept
    } = useProject();

    // Local Refs / State for imperative audio APIs
    const audioRef = useRef<HTMLAudioElement>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
    const visualizerRef = useRef<VisualizerHandle>(null);
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

    // --- Audio Init ---
    const initAudioSystem = useCallback(() => {
        if (audioContextRef.current || !audioRef.current) return;
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        const analyserNode = ctx.createAnalyser();
        analyserNode.fftSize = 256;
        const source = ctx.createMediaElementSource(audioRef.current);
        source.connect(analyserNode);
        analyserNode.connect(ctx.destination);
        audioContextRef.current = ctx;
        sourceNodeRef.current = source;
        setAnalyser(analyserNode);
        trackAction('audioSystemInit');
    }, [trackAction]);

    // --- Feature Hooks ---
    const {
        startProcessing,
        processingStatus,
        errorMsg: processingError,
        setErrorMsg: setProcessingError,
        processSceneQueue
    } = useMediaProcessing({
        setLrcContent,
        setScenes,
        setConcept,
        setCurrentStep,

        selectedStyle,
        selectedGenre,
        aspectRatio
    });

    const {
        recorderState,
        startRecording,
        finishRecording,
        errorMsg: recorderError,
        setErrorMsg: setRecorderError
    } = useAudioRecorder({
        audioRef,
        visualizerRef,
        audioContextRef,
        sourceNodeRef,
        initAudioSystem,
        projectData: {
            scenes,
            lrcContent,
            style: selectedStyle,
            aspectRatio,
            duration
        }
    });

    // --- Effects ---

    // API Key Check
    useEffect(() => {
        const checkKey = async () => {
            if ((window as any).aistudio) {
                const hasKey = await (window as any).aistudio.hasSelectedApiKey();
                setHasApiKey(hasKey);
            } else {
                setHasApiKey(true);
            }
        };
        checkKey();
    }, [setHasApiKey]);

    // Sync Audio Playback
    // Audio Event Handlers (passed to <audio> tag)
    const handleTimeUpdate = useCallback(() => {
        if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
        }
    }, [setCurrentTime]);

    const handleLoadedMetadata = useCallback(() => {
        if (audioRef.current) {
            setDuration(audioRef.current.duration);
        }
    }, [setDuration]);

    const handleEnded = useCallback(() => {
        setIsPlaying(false);
        if (recorderState === RecorderState.RECORDING) {
            finishRecording();
        }
    }, [recorderState, finishRecording, setIsPlaying]);

    // Sync Volume
    useEffect(() => {
        if (audioRef.current) audioRef.current.volume = volume;
    }, [volume]);

    // Image Generation Queue
    useEffect(() => {
        // Allow topping up the queue even if some are already generating
        // processSceneQueue internally checks the concurrency limit
        if (scenes.length > 0) {
            processSceneQueue(scenes);
        }
    }, [scenes, processSceneQueue]);

    // --- Handlers ---
    const handleSelectKey = async () => {
        if ((window as any).aistudio) {
            try {
                await (window as any).aistudio.openSelectKey();
                setHasApiKey(true);
                trackAction('apiKeySelected');
            } catch (e) {
                console.error("Failed to select key", e);
            }
        }
    };

    const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setAudioFile(file);
        setAudioSrc(URL.createObjectURL(file));
        setCurrentTime(0);
        setLrcContent("");
        setScenes([]);
        setCurrentStep('processing');

        await startProcessing(file);
    };

    const togglePlay = async () => {
        if (!audioRef.current) return;
        if (!audioContextRef.current) initAudioSystem();
        if (audioContextRef.current?.state === 'suspended') await audioContextRef.current.resume();

        // Update global state and IMPERATIVELY control audio
        // We need to keep them in sync. setIsPlaying flips the state, but we also act on the ref.
        if (audioRef.current.paused) {
            audioRef.current.play();
            setIsPlaying(true);
            trackAction('togglePlay', { isPlaying: true });
        } else {
            audioRef.current.pause();
            setIsPlaying(false);
            trackAction('togglePlay', { isPlaying: false });
        }
    };

    const handleReset = () => {
        setCurrentStep('upload');
        setProcessingError(null);
        setRecorderError(null);
        trackAction('resetToUpload');
    };

    return {
        // Refs
        audioRef,
        visualizerRef,
        analyser,

        // Actions
        handleSelectKey,
        handleAudioUpload,
        togglePlay,
        handleReset,

        // Errors
        processingError,
        recorderError,
        setProcessingError,
        setRecorderError,

        // Status
        processingStatus,
        recorderState,

        // Direct controls if needed
        startRecording,
        onReanalyze: () => useProject().audioFile && startProcessing(useProject().audioFile!),
        startProcessing,

        // Audio Handlers
        handleTimeUpdate,
        handleLoadedMetadata,
        handleEnded
    };
};
