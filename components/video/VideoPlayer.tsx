import React, { useRef, useMemo } from 'react';
import { Play, AlertCircle } from 'lucide-react';
import { KaraokeVideo } from '../../types';
import { useVideoPlayback } from '../../hooks/useVideoPlayback';
import { useSceneSync } from '../../hooks/useSceneSync';
import { useLyricSync } from '../../hooks/useLyricSync';
import VideoBackground from './VideoBackground';
import LyricsOverlay from './LyricsOverlay';
import { getCDNUrl } from '../../utils/cdnUtils';

// --- Error/Retry Overlay ---
interface ErrorOverlayProps {
    error: string;
    onRetry: () => void;
}
const ErrorOverlay = ({ error, onRetry }: ErrorOverlayProps) => (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-[100] backdrop-blur-sm pointer-events-auto">
        <button
            onClick={(e) => {
                console.log("[VideoPlayer] ErrorOverlay clicked");
                e.stopPropagation(); // Stop propagation just in case
                onRetry();
            }}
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

interface VideoPlayerProps {
    video: KaraokeVideo;
    isActive: boolean;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ video, isActive }) => {
    // We use a generic media ref that can point to either audio or video
    const mediaRef = useRef<HTMLVideoElement>(null);

    // Playback Hook
    const {
        currentTime,
        progress,
        error,
        play
    } = useVideoPlayback(video, isActive, mediaRef);

    // Hoisted Sync Logic - Calculated here, passed down as stable objects
    const currentScene = useSceneSync(video.scenes || [], currentTime);
    const { currentLyric, prevLyric, nextLyric } = useLyricSync(video.lyrics || [], currentTime);

    // Detect if this is a full video (WebM) or just audio
    // We need to ignore query parameters (like firebase tokens) to check the extension
    const isVideoFile = useMemo(() => {
        if (!video.audioUrl) return false;
        try {
            // Decode the path to handle Firebase's encoded slashes (%2F) correctly
            const urlPath = new URL(video.audioUrl).pathname;
            const decodedPath = decodeURIComponent(urlPath).toLowerCase();

            // Check for webm or mp4 (rendering support)
            return decodedPath.endsWith('.webm') || decodedPath.endsWith('.mp4');
        } catch (e) {
            // Fallback for relative paths or invalid URLs
            return video.audioUrl.toLowerCase().split('?')[0].endsWith('.webm');
        }
    }, [video.audioUrl]);

    const videoSrc = useMemo(() => {
        // Use CDN for playback to robustify streaming
        return getCDNUrl(video.audioUrl);
    }, [video.audioUrl]);

    return (
        <div className="absolute inset-0 w-full h-full bg-slate-950">
            {/* 
              Video Element
              - Used for both Audio (hidden) and Video (visible) playback
              - Handled by useVideoPlayback hook
           */}
            <video
                ref={mediaRef}
                src={videoSrc}
                preload="auto"
                playsInline
                loop
                autoPlay={isActive}
                muted={false}
                crossOrigin="anonymous"
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${isVideoFile ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            />

            {/* 
               Dynamic Layers (Karaoke Mode)
               - Only show these if we are NOT playing a pre-rendered video file
               - This prevents double-lyrics and obscuring the recorded video
            */}
            {!isVideoFile && (
                <>
                    <VideoBackground
                        video={video}
                        currentScene={currentScene}
                    />

                    <LyricsOverlay
                        currentLyric={currentLyric}
                        prevLyric={prevLyric}
                        nextLyric={nextLyric}
                    />
                </>
            )}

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
        </div>
    );
};

export default VideoPlayer;
