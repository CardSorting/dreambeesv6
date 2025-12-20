
import React, { memo } from 'react';
import { KaraokeVideo } from '../types';
import { useVideoActions } from '../hooks/useVideoActions';
import VideoPlayer from './video/VideoPlayer';
import VideoControls from './video/VideoControls';
import VideoInfo from './video/VideoInfo';

interface VideoCardProps {
    video: KaraokeVideo;
    isActive: boolean;
    onUserClick: (userId: string) => void;
    onAuthRequired?: () => void;
}

const VideoCard: React.FC<VideoCardProps> = memo(({ video, isActive, onUserClick, onAuthRequired }) => {
    // Actions Hook - Handles social interactions
    // This hook mainly deals with auth/bookmarks/counts, which change rarely compared to 60fps playback
    const {
        bookmarked,
        toggleBookmark,
        handleShare,
        showShareToast,
        hasCountedView
    } = useVideoActions(video, isActive, onAuthRequired);

    return (
        <div className="relative w-full h-full overflow-hidden bg-slate-950 animate-scale-in">
            {/* Active Player Layer - Handles 60fps updates */}
            <VideoPlayer
                video={video}
                isActive={isActive}
            />

            {/* Static UI Layers - Should not re-render on playback tick */}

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

            {/* Notifications */}
            {showShareToast && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 glass-dark px-8 py-4 rounded-2xl z-50 animate-scale-in border border-indigo-500/30">
                    <p className="text-white text-xs font-black tracking-widest uppercase">Link copied to clipboard</p>
                </div>
            )}
        </div>
    );
}, (prev, next) => {
    // Optimization: VideoCard only re-renders if active state changes, video ID changes, or callbacks change.
    // Deep equality check for props is generally fast enough here.
    return (
        prev.isActive === next.isActive &&
        prev.video.id === next.video.id &&
        prev.onUserClick === next.onUserClick
    );
});

export default VideoCard;

