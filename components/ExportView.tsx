import React from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from './VisualizerCanvas';
import { Scene, LyricLine, RecorderState } from '../types';

interface ExportViewProps {
    aspectRatio: '16:9' | '9:16';
    visualizerRef: React.RefObject<VisualizerHandle>;
    parsedLyrics: LyricLine[];
    scenes: Scene[];
    currentTime: number;
    isPlaying: boolean;
    analyser: AnalyserNode | null;
    recorderState: RecorderState;
    startRecording: () => void;
    setCurrentStep: (step: any) => void;
}

const ExportView: React.FC<ExportViewProps> = ({
    aspectRatio, visualizerRef, parsedLyrics, scenes, currentTime, isPlaying, analyser,
    recorderState, startRecording, setCurrentStep
}) => {

    const containerClass = aspectRatio === '16:9'
        ? "relative w-[80vw] aspect-video"
        : "relative h-[80vh] aspect-[9/16]";

    const canvasWidth = aspectRatio === '16:9' ? 1920 : 1080;
    const canvasHeight = aspectRatio === '16:9' ? 1080 : 1920;

    return (
        <div className="flex flex-col items-center justify-center h-screen bg-black relative">
            <div className="absolute top-8 left-8 z-50">
                <button onClick={() => setCurrentStep('studio')} className="text-white/50 hover:text-white flex items-center gap-2 transition-colors">
                    <ArrowLeft className="w-5 h-5" /> Back to Studio
                </button>
            </div>

            <div className={`${containerClass} bg-black shadow-2xl ring-1 ring-slate-800 rounded-lg overflow-hidden group transition-all duration-500`}>
                <VisualizerCanvas
                    ref={visualizerRef}
                    lyrics={parsedLyrics}
                    scenes={scenes}
                    currentTime={currentTime}
                    width={canvasWidth}
                    height={canvasHeight}
                    isPlaying={isPlaying}
                    analyser={analyser}
                    watermarkText="DreamBees"
                />

                {/* Overlay Controls for Export */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center backdrop-blur-sm">
                    {recorderState === RecorderState.IDLE || recorderState === RecorderState.COMPLETED ? (
                        <button
                            onClick={startRecording}
                            className="bg-white text-black px-10 py-5 rounded-full font-bold text-xl hover:scale-110 transition-transform shadow-[0_0_50px_rgba(255,255,255,0.3)] flex items-center gap-4"
                        >
                            <div className="w-4 h-4 bg-red-600 rounded-full animate-pulse" />
                            START RECORDING
                        </button>
                    ) : (
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-16 h-16 border-4 border-white/20 border-t-red-500 rounded-full animate-spin" />
                            <span className="text-white font-mono tracking-widest uppercase">Recording in progress</span>
                        </div>
                    )}
                </div>

                {recorderState === RecorderState.RECORDING && (
                    <div className="absolute top-8 right-8 flex items-center gap-2 bg-red-600 text-white px-4 py-1.5 rounded font-bold animate-pulse z-20">
                        REC
                    </div>
                )}
            </div>

            {recorderState === RecorderState.COMPLETED && (
                <div className="mt-8 flex items-center gap-2 text-green-400 animate-in slide-in-from-bottom-4">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Video saved successfully</span>
                </div>
            )}
        </div>
    );
};

export default ExportView;
