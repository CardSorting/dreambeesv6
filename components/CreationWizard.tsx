import React from 'react';
import { useProject } from '../contexts/ProjectContext';
import { Upload, Wand2, Music4, Share2 } from 'lucide-react';

// Components (We will pass these as children or import them)
import UploadView from './UploadView';
import ProcessingView from './ProcessingView';
import StudioView from './StudioView';
import ExportView from './ExportView';

interface CreationWizardProps {
    // Props passed down from orchestration to views
    onAudioUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    processingStatus: any;
    processingError: string | null;
    onResetProcessing: () => void;
    // Studio Refs
    audioRef: React.RefObject<HTMLAudioElement>;
    visualizerRef: React.RefObject<any>;
    analyser: AnalyserNode | null;
    togglePlay: () => void;
    onReanalyze: () => void;
    // Export Refs
    recorderState: any;
    startRecording: () => void;
}

const STEPS = [
    { id: 'upload', label: 'Upload', icon: Upload },
    { id: 'processing', label: 'Magic', icon: Wand2 },
    { id: 'studio', label: 'Studio', icon: Music4 },
    { id: 'export', label: 'Export', icon: Share2 }
];

const CreationWizard: React.FC<CreationWizardProps> = ({
    onAudioUpload,
    processingStatus,
    processingError,
    onResetProcessing,
    audioRef,
    visualizerRef,
    analyser,
    togglePlay,
    onReanalyze,
    recorderState,
    startRecording
}) => {
    const {
        currentStep,
        setCurrentStep,
        // Grab other state needed for views directly from context in the views themselves?
        // Ideally yes, but we are in transition. For now we pass props for logic, consume context for data.
        selectedStyle, setSelectedStyle,
        aspectRatio, setAspectRatio,
        scenes,
        currentTime, duration, isPlaying, volume,
        lrcContent, parsedLyrics, audioFile,
        setLrcContent, setCurrentTime, setVolume
    } = useProject();

    // Helper to determine step progress
    const getStepStatus = (stepId: string) => {
        const stepOrder = ['upload', 'processing', 'studio', 'export'];
        const currentIndex = stepOrder.indexOf(currentStep);
        const stepIndex = stepOrder.indexOf(stepId);

        if (currentStep === stepId) return 'current';
        if (stepOrder.indexOf(currentStep) === -1) return 'idle'; // collections
        if (currentIndex > stepIndex) return 'completed';
        return 'idle';
    };

    if (currentStep === 'collections') return null; // Logic handled in App.tsx routing for now

    return (
        <div className="w-full h-screen flex flex-col">
            {/* Stepper Header - Hidden on small screens or Studio mode to save space? 
                Actually, let's keep it minimal in Studio, bigger in Upload.
            */}
            {currentStep !== 'studio' && currentStep !== 'export' && (
                <div className="w-full max-w-3xl mx-auto pt-8 pb-4 px-6">
                    <div className="relative flex justify-between items-center">
                        {/* Connecting Line */}
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-0.5 bg-slate-800 -z-10" />

                        {STEPS.map((step) => {
                            const status = getStepStatus(step.id);
                            return (
                                <div key={step.id} className="flex flex-col items-center gap-2 bg-slate-950 px-2">
                                    <div className={`
                                        w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 border-2
                                        ${status === 'current' ? 'bg-indigo-600 border-indigo-500 text-white scale-110 shadow-[0_0_20px_rgba(79,70,229,0.5)]' :
                                            status === 'completed' ? 'bg-slate-800 border-indigo-500/50 text-indigo-400' :
                                                'bg-slate-900 border-slate-800 text-slate-600'}
                                    `}>
                                        <step.icon className="w-4 h-4" />
                                    </div>
                                    <span className={`text-xs font-medium uppercase tracking-wider transition-colors duration-300
                                        ${status === 'current' ? 'text-white' :
                                            status === 'completed' ? 'text-indigo-400' :
                                                'text-slate-600'}
                                    `}>
                                        {step.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Content Area */}
            <div className="flex-1 relative">
                {currentStep === 'upload' && (
                    <UploadView
                        onAudioUpload={onAudioUpload}
                        errorMsg={processingError}
                    />
                )}

                {currentStep === 'processing' && (
                    <ProcessingView
                        processingStatus={processingStatus}
                        errorMsg={processingError}
                        onReset={onResetProcessing}
                    />
                )}

                {currentStep === 'studio' && (
                    <StudioView
                        audioRef={audioRef}
                        visualizerRef={visualizerRef}
                        analyser={analyser}
                        togglePlay={togglePlay}
                        onReanalyze={onReanalyze}
                    />
                )}

                {currentStep === 'export' && (
                    <ExportView
                        visualizerRef={visualizerRef}
                        analyser={analyser}
                        recorderState={recorderState}
                        startRecording={startRecording}
                    />
                )}
            </div>
        </div>
    );
};

export default CreationWizard;
