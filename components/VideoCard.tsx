
import React from 'react';
import { Play, AlertCircle } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { useVideoActions } from '../hooks/useVideoActions';
import { useVideoPlayback } from '../hooks/useVideoPlayback';
import { useSceneSync } from '../hooks/useSceneSync';
import { useLyricSync } from '../hooks/useLyricSync';
import VideoBackground from './video/VideoBackground';
import LyricsOverlay from './video/LyricsOverlay';
import VideoControls from './video/VideoControls';
import VideoInfo from './video/VideoInfo';

// --- Error/Retry Overlay ---
interface ErrorOverlayProps {
    error: string;
    onRetry: () => void;
}
const ErrorOverlay = ({ error, onRetry }: ErrorOverlayProps) => (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-50 backdrop-blur-sm">
        <button
            onClick={onRetry}
            className="flex flex-col items-center gap-4 group"
        >
            <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-all group-hover:scale-110">
                {error === 'Tap to play' ? (
                    <Play className="w-8 h-8 text-white fill-white" />
                ) : (
                    <AlertCircle className="w-8 h-8 text-red-400" />
                )}
            </div>
            <p className="text-xs font-black text-white tracking-widest uppercase">{error}</p>
        </button>
    </div>
);


// --- Main Orchestrator Component ---

interface VideoCardProps {
    video: KaraokeVideo;
    isActive: boolean;
    onUserClick: (userId: string) => void;
    onAuthRequired?: () => void;
}

const VideoCard: React.FC<VideoCardProps> = ({ video, isActive, onUserClick, onAuthRequired }) => {
    const audioRef = React.useRef<HTMLAudioElement>(null);

    // Playback Hook
    const {
        currentTime,
        progress,
        error,
        play
    } = useVideoPlayback(video, isActive, audioRef);

    // Hoisted Sync Logic - Calculated here, passed down as stable objects
    const currentScene = useSceneSync(video.scenes || [], currentTime);
    const { currentLyric, prevLyric, nextLyric } = useLyricSync(video.lyrics || [], currentTime);


    // Actions Hook - Handles social interactions
    const {
        bookmarked,
        toggleBookmark,
        handleShare,
        showShareToast,
        hasCountedView
    } = useVideoActions(video, isActive, onAuthRequired);

    return (
        <div className="relative w-full h-full overflow-hidden bg-slate-950 animate-scale-in">
            {/* Audio Source - The heartbeat of the card */}
            <audio
                ref={audioRef}
                src={video.audioUrl}
                preload="auto"
                playsInline
                loop
                muted={false}
                crossOrigin="anonymous"
            />

            {/* Visual Layers */}
            <VideoBackground
                video={video}
                currentScene={currentScene}
            />

            <LyricsOverlay
                currentLyric={currentLyric}
                prevLyric={prevLyric}
                nextLyric={nextLyric}
            />

            {/* Interaction Layers */}
            <VideoControls
                bookmarked={bookmarked}
                toggleBookmark={toggleBookmark}
                handleShare={handleShare}
            />

            <VideoInfo
                video={video}
                onUserClick={onUserClick}
                hasCountedView={hasCountedView}
            />

            {/* Feedback & Error States */}
            {error && (
                <ErrorOverlay error={error} onRetry={play} />
            )}

            {/* Progress Indicator */}
            <div className="absolute top-0 left-0 right-0 h-1 z-30 pointer-events-none">
                <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-100 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                    style={{ width: `${progress}%` }}
                />
            </div>

            {/* Notifications */}
            {showShareToast && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 glass-dark px-8 py-4 rounded-2xl z-50 animate-scale-in border border-indigo-500/30">
                    <p className="text-white text-xs font-black tracking-widest uppercase">Link copied to clipboard</p>
                </div>
            )}
        </div>
    );
};

export default VideoCard;
