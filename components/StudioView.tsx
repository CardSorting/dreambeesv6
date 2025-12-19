import React from 'react';
import { Play, Pause, ArrowLeft, Monitor, Smartphone, ChevronRight, Loader2, Edit3, RefreshCw, AlertCircle, Image as ImageIcon } from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from './VisualizerCanvas';
import { Scene, LyricLine } from '../types';
import { formatTime } from '../utils/lrcParser';

interface StudioViewProps {
    scenes: Scene[];
    completedScenes: number;
    totalScenes: number;
    progressPercent: number;
    currentTime: number;
    duration: number;
    isPlaying: boolean;
    volume: number;
    lrcContent: string;
    parsedLyrics: LyricLine[];
    aspectRatio: '16:9' | '9:16';
    audioRef: React.RefObject<HTMLAudioElement>;
    visualizerRef: React.RefObject<VisualizerHandle>;
    analyser: AnalyserNode | null;
    audioFile: File | null;

    // Actions
    setAspectRatio: (ar: '16:9' | '9:16') => void;
    setCurrentStep: (step: any) => void;
    togglePlay: () => void;
    setCurrentTime: (t: number) => void;
    setVolume: (v: number) => void;
    setLrcContent: (c: string) => void;
    onReanalyze: () => void;
}

const StudioView: React.FC<StudioViewProps> = ({
    scenes, completedScenes, totalScenes, progressPercent,
    currentTime, duration, isPlaying, volume,
    lrcContent, parsedLyrics, aspectRatio,
    audioRef, visualizerRef, analyser, audioFile,
    setAspectRatio, setCurrentStep, togglePlay, setCurrentTime, setVolume, setLrcContent, onReanalyze
}) => {

    // Determine container size based on aspect ratio
    const containerClass = aspectRatio === '16:9'
        ? "aspect-video w-full max-h-full"
        : "aspect-[9/16] h-full max-h-full";

    const canvasWidth = aspectRatio === '16:9' ? 1920 : 1080;
    const canvasHeight = aspectRatio === '16:9' ? 1080 : 1920;

    return (
        <div className="flex h-screen overflow-hidden bg-slate-950">
            {/* LEFT SIDEBAR: SCENES */}
            <div className="w-72 bg-slate-900/50 border-r border-slate-800 flex flex-col backdrop-blur-xl z-20">
                <div className="p-4 border-b border-slate-800">
                    <div className="flex justify-between items-center mb-2">
                        <span className="font-bold text-slate-400 text-xs uppercase tracking-wider">Story Scenes</span>
                        <span className="text-xs font-mono text-indigo-400">{completedScenes}/{totalScenes}</span>
                    </div>
                    {/* Generation Progress Bar */}
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-indigo-500 transition-all duration-500 ease-out relative"
                            style={{ width: `${progressPercent}%` }}
                        >
                            {progressPercent < 100 && (
                                <div className="absolute inset-0 bg-white/30 animate-[shimmer_1s_infinite]" />
                            )}
                        </div>
                    </div>
                    {progressPercent < 100 && (
                        <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" /> Generating visuals in background...
                        </div>
                    )}
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    {scenes.map((scene, idx) => (
                        <div
                            key={scene.id}
                            onClick={() => {
                                if (audioRef.current) {
                                    audioRef.current.currentTime = scene.time;
                                    setCurrentTime(scene.time);
                                }
                            }}
                            className={`group relative rounded-lg overflow-hidden border transition-all cursor-pointer ${currentTime >= scene.time && (!scenes[idx + 1] || currentTime < scenes[idx + 1].time)
                                ? 'border-indigo-500 ring-1 ring-indigo-500/50'
                                : 'border-slate-800 hover:border-slate-600'
                                }`}
                        >
                            <div className="aspect-video bg-slate-950 relative">
                                {scene.imageUrl ? (
                                    <img src={scene.imageUrl} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-700 bg-slate-900/50">
                                        {scene.status === 'generating' ? (
                                            <>
                                                <Loader2 className="w-5 h-5 animate-spin text-indigo-500 mb-2" />
                                                <span className="text-[10px] text-indigo-400">Generating...</span>
                                            </>
                                        ) : scene.status === 'error' ? (
                                            <AlertCircle className="w-6 h-6 text-red-500/50" />
                                        ) : (
                                            <ImageIcon className="w-6 h-6" />
                                        )}
                                    </div>
                                )}
                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                                    <div className="text-xs font-medium text-white line-clamp-1">{scene.description}</div>
                                    <div className="text-[10px] text-slate-400 font-mono">{formatTime(scene.time)}</div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* CENTER: STAGE */}
            <div className="flex-1 flex flex-col relative z-10">
                {/* Header */}
                <div className="h-14 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/30 backdrop-blur-md">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setCurrentStep('upload')} className="flex items-center gap-2 text-slate-500 hover:text-white transition-colors text-sm">
                            <ArrowLeft className="w-4 h-4" /> Start Over
                        </button>
                        <div className="h-4 w-px bg-slate-800"></div>
                        <div className="flex bg-slate-800/50 rounded-lg p-0.5">
                            <button
                                onClick={() => setAspectRatio('16:9')}
                                className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-2 transition-all ${aspectRatio === '16:9' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                            >
                                <Monitor className="w-3 h-3" /> 16:9
                            </button>
                            <button
                                onClick={() => setAspectRatio('9:16')}
                                className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-2 transition-all ${aspectRatio === '9:16' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                            >
                                <Smartphone className="w-3 h-3" /> 9:16
                            </button>
                        </div>
                    </div>

                    <div className="font-semibold text-slate-200 text-sm tracking-wide flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                        STUDIO MODE
                    </div>

                    <button
                        onClick={() => setCurrentStep('export')}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded text-sm font-medium transition-all flex items-center gap-2"
                    >
                        Export <ChevronRight className="w-4 h-4" />
                    </button>
                </div>

                {/* Canvas Area */}
                <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden p-8">
                    <div className={`${containerClass} shadow-2xl ring-1 ring-slate-800 relative bg-slate-900 rounded-lg overflow-hidden transition-all duration-500`}>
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
                    </div>
                </div>

                {/* Bottom Transport Bar */}
                <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center px-6 gap-6">
                    <button
                        onClick={togglePlay}
                        className="w-12 h-12 flex items-center justify-center bg-white text-black hover:scale-105 rounded-full transition-all shadow-lg shadow-white/10"
                    >
                        {isPlaying ? <Pause className="fill-current w-5 h-5" /> : <Play className="fill-current w-5 h-5 ml-1" />}
                    </button>

                    <div className="flex-1 flex flex-col gap-2">
                        <div className="flex justify-between text-xs font-mono text-slate-400">
                            <span>{formatTime(currentTime)}</span>
                            <span>{formatTime(duration)}</span>
                        </div>
                        <div className="relative group h-2 bg-slate-800 rounded-full cursor-pointer">
                            <div
                                className="absolute left-0 top-0 bottom-0 bg-indigo-500 rounded-full group-hover:bg-indigo-400 transition-colors"
                                style={{ width: `${(currentTime / duration) * 100}%` }}
                            />
                            <input
                                type="range"
                                min="0"
                                max={duration || 100}
                                value={currentTime}
                                onChange={(e) => {
                                    const t = parseFloat(e.target.value);
                                    if (audioRef.current) audioRef.current.currentTime = t;
                                    setCurrentTime(t);
                                }}
                                className="absolute inset-0 w-full opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>

                    <div className="w-32 flex flex-col gap-1">
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Volume</span>
                        <input
                            type="range" min="0" max="1" step="0.05"
                            value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))}
                            className="h-1 bg-slate-700 rounded-full accent-slate-300 cursor-pointer"
                        />
                    </div>
                </div>
            </div>

            {/* RIGHT SIDEBAR: LYRICS */}
            <div className="w-80 bg-slate-900/50 border-l border-slate-800 flex flex-col backdrop-blur-xl z-20">
                <div className="p-4 border-b border-slate-800 font-bold text-slate-400 text-xs uppercase tracking-wider flex items-center gap-2">
                    <Edit3 className="w-3 h-3" /> Lyrics Editor
                </div>
                <textarea
                    className="flex-1 bg-transparent p-4 text-sm font-mono text-slate-300 resize-none outline-none focus:bg-slate-800/50 transition-colors"
                    value={lrcContent}
                    onChange={(e) => setLrcContent(e.target.value)}
                    spellCheck={false}
                />
                <div className="p-4 border-t border-slate-800 bg-slate-900/80">
                    <button
                        onClick={onReanalyze}
                        disabled={!audioFile}
                        className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded border border-slate-700 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                        <RefreshCw className="w-3 h-3" /> Regenerate Analysis
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StudioView;
