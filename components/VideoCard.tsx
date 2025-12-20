
import React, { useMemo, memo, useEffect } from 'react';
import { Eye, Bookmark, Share2, Play, AlertCircle } from 'lucide-react';
import { KaraokeVideo, Scene, LyricLine } from '../types';
import { formatViewCount } from '../services/data/dataService';
import { useVideoActions } from '../hooks/useVideoActions';
import { useVideoPlayback } from '../hooks/useVideoPlayback';

// --- Sub-Components ---

// 1. Scene Background & Gradient
interface VideoBackgroundProps {
    video: KaraokeVideo;
    currentTime: number;
}

const VideoBackground = memo(({ video, currentTime }: VideoBackgroundProps) => {
    // Optimized scene lookup - Find latest scene before currentTime
    const currentScene = useMemo(() => {
        if (!video.scenes?.length) return null;
        // Optimization: Assuming scenes are sorted by time. Iterate backwards.
        for (let i = video.scenes.length - 1; i >= 0; i--) {
            if (currentTime >= video.scenes[i].time) {
                return video.scenes[i];
            }
        }
        return video.scenes[0];
    }, [video.scenes, currentTime]);

    // Preload next scene image
    useEffect(() => {
        if (!currentScene || !video.scenes) return;
        const currentIndex = video.scenes.indexOf(currentScene);
        const nextScene = video.scenes[currentIndex + 1];
        if (nextScene?.imageUrl) {
            const img = new Image();
            img.src = nextScene.imageUrl;
        }
    }, [currentScene, video.scenes]);

    const [color1, color2] = useMemo(() => {
        const gradients = [
            ['#6366f1', '#a855f7'], // Indigo to Purple
            ['#f43f5e', '#fb923c'], // Rose to Orange
            ['#06b6d4', '#3b82f6'], // Cyan to Blue
            ['#10b981', '#3b82f6'], // Emerald to Blue
            ['#8b5cf6', '#ec4899'], // Violet to Pink
        ];
        // Stable color generation based on ID
        let hash = 0;
        for (let i = 0; i < video.id.length; i++) {
            hash = ((hash << 5) - hash) + video.id.charCodeAt(i);
            hash |= 0;
        }
        return gradients[Math.abs(hash) % gradients.length];
    }, [video.id]);

    return (
        <>
            <div
                className="absolute inset-0 transition-colors duration-1000"
                style={{
                    background: `radial-gradient(circle at 50% 50%, ${color1}22 0%, transparent 70%), 
                                 radial-gradient(circle at 0% 0%, ${color2}11 0%, transparent 50%)`,
                }}
            >
                {currentScene?.imageUrl && (
                    <div className="absolute inset-0 transition-opacity duration-1000">
                        <img
                            key={currentScene.id} // Key change triggers animation re-run if desired, or allows React to diff
                            src={currentScene.imageUrl}
                            alt={currentScene.description}
                            className="w-full h-full object-cover opacity-60 animate-ken-burns"
                        />
                        <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" />
                    </div>
                )}
            </div>

            <div className="absolute inset-0 opacity-20 mix-blend-overlay pointer-events-none">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-30" />
            </div>
        </>
    );
}, (prev, next) => {
    // Custom comparison if needed, but strict props check usually fine provided video ref is stable
    // Re-render only if Scene changes or Video changes. 
    // Wait, currentTime changes every frame. 
    // We actually DO want to re-run the updated currentScene check.
    // However, if the RESULTING scene is the same, we might want to avoid re-rendering DOM?
    // The useMemo handles the calculation, but the component still renders.
    // React.memo here helps if the PARENT renders but props didn't change (unlikely loop).
    // To truly optimize: The parent passes `currentTime`. This component WILL re-render every frame.
    // Optimization is inside the component via useMemo for calculations.
    return prev.video === next.video && Math.floor(prev.currentTime) === Math.floor(next.currentTime); // Throttle bg updates to 1s? No, scenes might be shorter.
    // Actually, let's trust React's diffing for the DOM, but useMemo inside is key.
    // We can't strict compare currentTime unless we want to throttle updates.
    return false;
});


// 2. Lyrics Display
interface LyricsDisplayProps {
    lyrics: LyricLine[];
    currentTime: number;
}

const LyricsDisplay = memo(({ lyrics, currentTime }: LyricsDisplayProps) => {
    const currentIndex = useMemo(() => {
        return lyrics.findIndex((l, i) => {
            const next = lyrics[i + 1];
            return currentTime >= l.time && (!next || currentTime < next.time);
        });
    }, [lyrics, currentTime]);

    const currentLyric = lyrics[currentIndex];
    const prevLyric = lyrics[currentIndex - 1];
    const nextLyric = lyrics[currentIndex + 1];

    return (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="text-center px-12 space-y-8 max-w-xl">
                {prevLyric && (
                    <p className="text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 blur-[2px]">
                        {prevLyric.text}
                    </p>
                )}

                <div className="relative py-4">
                    {currentLyric && (
                        <p className="text-white text-4xl md:text-5xl font-black tracking-tighter leading-tight animate-fade-in drop-shadow-[0_0_30px_rgba(255,255,255,0.3)]">
                            {currentLyric.text.toUpperCase()}
                        </p>
                    )}
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-white/20 rounded-full" />
                </div>

                {nextLyric && (
                    <p className="text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 blur-[1px]">
                        {nextLyric.text}
                    </p>
                )}
            </div>
        </div>
    );
});


// 3. Static Footer Info (Title, Author, Stats)
interface VideoFooterProps {
    video: KaraokeVideo;
    onUserClick: (userId: string) => void;
    hasCountedView: boolean;
}

const VideoFooter = memo(({ video, onUserClick, hasCountedView }: VideoFooterProps) => (
    <div className="absolute bottom-0 left-0 right-0 p-8 pt-20 bg-gradient-to-t from-black via-black/40 to-transparent pointer-events-none z-20">
        <div className="max-w-md space-y-3 pointer-events-auto">
            <div className="flex items-center gap-2">
                <div className="h-0.5 w-8 bg-indigo-500" />
                <span className="text-[10px] font-black tracking-[0.2em] text-indigo-400 uppercase">
                    {video.genre || 'ORIGINAL'}
                </span>
            </div>

            <h2 className="text-2xl font-black text-white tracking-tight uppercase leading-none drop-shadow-lg">
                {video.title}
            </h2>

            <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 glass px-3 py-1.5 rounded-xl border border-white/5">
                    <Eye className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black text-white">
                        {formatViewCount(video.viewCount + (hasCountedView ? 1 : 0))}
                    </span>
                </div>
                <p
                    className="text-xs font-bold text-white/40 hover:text-white cursor-pointer transition-colors uppercase tracking-widest"
                    onClick={() => onUserClick(video.userId)}
                >
                    BY @{video.user.username}
                </p>
            </div>
        </div>
    </div>
));


// 4. Interaction Sidebar
interface ActionSidebarProps {
    bookmarked: boolean;
    toggleBookmark: (e?: React.MouseEvent) => void;
    handleShare: (e?: React.MouseEvent) => void;
}

const ActionSidebar = memo(({ bookmarked, toggleBookmark, handleShare }: ActionSidebarProps) => (
    <div className="absolute right-6 bottom-32 flex flex-col gap-8 items-center z-20 pointer-events-auto">
        <button
            onClick={toggleBookmark}
            className="flex flex-col items-center gap-1 group"
        >
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 ${bookmarked ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/40' : 'glass border border-white/10 text-white hover:bg-white/10'}`}>
                <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-current' : 'group-hover:scale-110'}`} />
            </div>
            <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">{bookmarked ? 'SAVED' : 'SAVE'}</span>
        </button>

        <button
            onClick={handleShare}
            className="flex flex-col items-center gap-1 group"
        >
            <div className="w-12 h-12 rounded-2xl glass border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-all duration-300">
                <Share2 className="w-5 h-5 group-hover:scale-110" />
            </div>
            <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">SHARE</span>
        </button>
    </div>
));


// 5. Playback Error Overlay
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


// --- Main Component ---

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

    // Actions Hook
    const {
        bookmarked,
        toggleBookmark,
        handleShare,
        showShareToast,
        hasCountedView
    } = useVideoActions(video, isActive, onAuthRequired);

    return (
        <div className="relative w-full h-full overflow-hidden bg-slate-950 animate-scale-in">
            {/* Audio Source */}
            <audio
                ref={audioRef}
                src={video.audioUrl}
                preload="auto"
                playsInline
                loop
                muted={false}
                crossOrigin="anonymous"
            />

            <VideoBackground video={video} currentTime={currentTime} />

            <LyricsDisplay lyrics={video.lyrics} currentTime={currentTime} />

            <ActionSidebar
                bookmarked={bookmarked}
                toggleBookmark={toggleBookmark}
                handleShare={handleShare}
            />

            <VideoFooter
                video={video}
                onUserClick={onUserClick}
                hasCountedView={hasCountedView}
            />

            {/* Error / Tap to Play Overlay */}
            {error && (
                <ErrorOverlay error={error} onRetry={play} />
            )}

            {/* Progress Bar */}
            <div className="absolute top-0 left-0 right-0 h-1 z-30 pointer-events-none">
                <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-100 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                    style={{ width: `${progress}%` }}
                />
            </div>

            {/* Toasts */}
            {showShareToast && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 glass-dark px-8 py-4 rounded-2xl z-50 animate-scale-in border border-indigo-500/30">
                    <p className="text-white text-xs font-black tracking-widest uppercase">Link copied to clipboard</p>
                </div>
            )}
        </div>
    );
};

export default VideoCard;
