import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
    AlertCircle,
} from 'lucide-react';

// Types
import { RecorderState } from './types';

// Components
import KeySelection from './components/KeySelection';
import UploadView from './components/UploadView';
import ProcessingView from './components/ProcessingView';
import StudioView from './components/StudioView';
import ExportView from './components/ExportView';
import CollectionsView from './components/CollectionsView';

// Hooks
import { useProjectState } from './hooks/useProjectState';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useMediaProcessing } from './hooks/useMediaProcessing';
import { useObservability } from './hooks/useObservability';
import { useAuth } from './hooks/useAuth';

// Utils
import { VisualizerHandle } from './components/VisualizerCanvas';
import AuthView from './components/AuthView';

const App: React.FC = () => {
    const { trackAction } = useObservability();
    const { user, loading: authLoading, signInWithGoogle, logout } = useAuth();

    // 1. Centralized Project State
    const {
        currentStep, setCurrentStep,
        audioSrc, setAudioSrc,
        audioFile, setAudioFile,
        lrcContent, setLrcContent,
        parsedLyrics,
        scenes, setScenes,
        selectedStyle, setSelectedStyle,
        aspectRatio, setAspectRatio,
        hasApiKey, setHasApiKey
    } = useProjectState();

    // 2. Transformed UI State (Playback)
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

    // 3. Refs
    const audioRef = useRef<HTMLAudioElement>(null);
    const visualizerRef = useRef<VisualizerHandle>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

    // --- Logic Orchestration ---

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

    // 4. Custom Hooks for Features
    const {
        startProcessing,
        processingStatus,
        errorMsg: processingError,
        setErrorMsg: setProcessingError,
        processSceneQueue
    } = useMediaProcessing({
        setLrcContent,
        setScenes,
        setCurrentStep,
        selectedStyle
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

    const combinedError = processingError || recorderError;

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
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const updateTime = () => setCurrentTime(audio.currentTime);
        const updateDuration = () => setDuration(audio.duration);
        const onEnded = () => {
            setIsPlaying(false);
            if (recorderState === RecorderState.RECORDING) finishRecording();
        };

        audio.addEventListener('timeupdate', updateTime);
        audio.addEventListener('loadedmetadata', updateDuration);
        audio.addEventListener('ended', onEnded);
        return () => {
            audio.removeEventListener('timeupdate', updateTime);
            audio.removeEventListener('loadedmetadata', updateDuration);
            audio.removeEventListener('ended', onEnded);
        };
    }, [recorderState, finishRecording]);

    // Sync Volume
    useEffect(() => {
        if (audioRef.current) audioRef.current.volume = volume;
    }, [volume]);

    // Image Generation Queue Effect
    useEffect(() => {
        const isGenerating = scenes.some(s => s.status === 'generating');
        if (!isGenerating && scenes.length > 0) {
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

        if (isPlaying) audioRef.current.pause();
        else audioRef.current.play();
        setIsPlaying(!isPlaying);
        trackAction('togglePlay', { isPlaying: !isPlaying });
    };

    const handleReset = () => {
        setCurrentStep('upload');
        setProcessingError(null);
        setRecorderError(null);
        trackAction('resetToUpload');
    };

    // --- Render ---

    if (authLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-slate-950 text-white">
                <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
            </div>
        );
    }

    if (!user) {
        return <AuthView onSignIn={signInWithGoogle} />;
    }

    if (!hasApiKey) {
        return <KeySelection onSelectKey={handleSelectKey} />;
    }

    return (
        <>
            <audio ref={audioRef} src={audioSrc || undefined} crossOrigin="anonymous" />

            {/* Global Actions Overlay */}
            <div className="fixed top-6 right-6 z-[100] flex items-center gap-4">
                <button
                    onClick={logout}
                    className="bg-white/5 hover:bg-white/10 text-white/60 hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-all backdrop-blur-md border border-white/5"
                >
                    Sign Out
                </button>
            </div>

            <div className="fixed top-6 left-6 z-[100] flex items-center gap-4">
                {currentStep !== 'collections' && (
                    <button
                        onClick={() => setCurrentStep('collections')}
                        className="bg-white/5 hover:bg-white/10 text-white/60 hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-all backdrop-blur-md border border-white/5"
                    >
                        My Collections
                    </button>
                )}
            </div>

            {combinedError && currentStep !== 'processing' && currentStep !== 'upload' && (
                <div className="fixed top-4 right-4 z-[100] bg-red-500 text-white px-6 py-4 rounded shadow-2xl animate-in slide-in-from-top-4 flex items-center gap-4">
                    <AlertCircle className="w-5 h-5" />
                    {combinedError}
                    <button
                        onClick={() => { setProcessingError(null); setRecorderError(null); }}
                        className="ml-2 opacity-50 hover:opacity-100"
                    >
                        ✕
                    </button>
                </div>
            )}

            {currentStep === 'upload' && (
                <UploadView
                    selectedStyle={selectedStyle}
                    setSelectedStyle={setSelectedStyle}
                    aspectRatio={aspectRatio}
                    setAspectRatio={setAspectRatio}
                    onAudioUpload={handleAudioUpload}
                    errorMsg={combinedError}
                />
            )}

            {currentStep === 'processing' && (
                <ProcessingView
                    processingStatus={processingStatus}
                    selectedStyle={selectedStyle}
                    errorMsg={combinedError}
                    onReset={handleReset}
                />
            )}

            {currentStep === 'studio' && (
                <StudioView
                    scenes={scenes}
                    completedScenes={scenes.filter(s => s.status === 'completed').length}
                    totalScenes={scenes.length}
                    progressPercent={scenes.length > 0 ? (scenes.filter(s => s.status === 'completed').length / scenes.length) * 100 : 0}
                    currentTime={currentTime}
                    duration={duration}
                    isPlaying={isPlaying}
                    volume={volume}
                    lrcContent={lrcContent}
                    parsedLyrics={parsedLyrics}
                    aspectRatio={aspectRatio}
                    audioRef={audioRef}
                    visualizerRef={visualizerRef}
                    analyser={analyser}
                    audioFile={audioFile}
                    setAspectRatio={setAspectRatio}
                    setCurrentStep={setCurrentStep}
                    togglePlay={togglePlay}
                    setCurrentTime={setCurrentTime}
                    setVolume={setVolume}
                    setLrcContent={setLrcContent}
                    onReanalyze={() => audioFile && startProcessing(audioFile)}
                />
            )}

            {currentStep === 'export' && (
                <ExportView
                    aspectRatio={aspectRatio}
                    visualizerRef={visualizerRef}
                    parsedLyrics={parsedLyrics}
                    scenes={scenes}
                    currentTime={currentTime}
                    isPlaying={isPlaying}
                    analyser={analyser}
                    recorderState={recorderState}
                    startRecording={startRecording}
                    setCurrentStep={setCurrentStep}
                />
            )}

            {currentStep === 'collections' && (
                <CollectionsView onBack={() => setCurrentStep('upload')} />
            )}
        </>
    );
};

export default App;