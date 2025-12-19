import React, { useRef, useEffect, useCallback, useState } from 'react';
import { AlertCircle } from 'lucide-react';

// Types
import { RecorderState } from './types';

// Context
import { ProjectProvider, useProject } from './contexts/ProjectContext';

// Components
import CreationWizard from './components/CreationWizard';
import CollectionsView from './components/CollectionsView';
import AuthView from './components/AuthView';
import KeySelection from './components/KeySelection';
import { VisualizerHandle } from './components/VisualizerCanvas';

// Hooks
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useMediaProcessing } from './hooks/useMediaProcessing';
import { useObservability } from './hooks/useObservability';
import { useAuth } from './hooks/useAuth';
import { useAppOrchestration } from './hooks/useAppOrchestration';

// Inner App Component that consumes context
const AppContent: React.FC = () => {
    const { trackAction } = useObservability();
    const { user, loading: authLoading, signInWithGoogle, logout } = useAuth();

    // Consume Project Context (only needed for simple UI flags now)
    const {
        currentStep, setCurrentStep,
        hasApiKey, setHasApiKey,
        audioFile,
        audioSrc
    } = useProject();

    // Consume Orchestration Hook (All logic lives here)
    const {
        // Refs
        audioRef, visualizerRef, analyser,
        // Actions
        handleSelectKey, handleAudioUpload, togglePlay, handleReset,
        // Errors
        processingError, recorderError,
        setProcessingError, setRecorderError,
        // Status
        processingStatus, recorderState,
        // Access
        startRecording, onReanalyze,
        startProcessing,
        // Handlers
        handleTimeUpdate, handleLoadedMetadata, handleEnded
    } = useAppOrchestration();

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
        <div className="min-h-screen bg-slate-950 text-white font-sans selection:bg-indigo-500/30">
            <audio
                ref={audioRef}
                src={audioSrc || undefined}
                crossOrigin="anonymous"
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={handleEnded}
            />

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
                {currentStep !== 'collections' && currentStep !== 'studio' && currentStep !== 'export' && (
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

            {currentStep === 'collections' ? (
                <CollectionsView onBack={() => setCurrentStep('upload')} />
            ) : (
                <CreationWizard
                    onAudioUpload={handleAudioUpload}
                    processingStatus={processingStatus}
                    processingError={combinedError}
                    onResetProcessing={() => {
                        setCurrentStep('upload');
                        setProcessingError(null);
                        setRecorderError(null);
                    }}
                    audioRef={audioRef}
                    visualizerRef={visualizerRef}
                    analyser={analyser}
                    togglePlay={togglePlay}
                    onReanalyze={() => audioFile && startProcessing(audioFile)}
                    recorderState={recorderState}
                    startRecording={startRecording}
                />
            )}
        </div>
    );
};

// Root Component
const App: React.FC = () => {
    return (
        <ProjectProvider>
            <AppContent />
        </ProjectProvider>
    );
};

export default App;