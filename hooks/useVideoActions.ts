import React, { useState, useCallback, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
    isBookmarked,
    bookmarkVideo,
    removeBookmark,
    incrementViewCount
} from '../services/data/dataService';
import { KaraokeVideo } from '../types';

// Session-level cache to prevent re-counting if components remount
const sessionViewCache = new Set<string>();

export const useVideoActions = (video: KaraokeVideo, isActive: boolean, onAuthRequired?: () => void) => {
    const { user: currentUser } = useAuth();
    const [bookmarked, setBookmarked] = useState(false);
    const [hasCountedView, setHasCountedView] = useState(sessionViewCache.has(video.id));
    const [showShareToast, setShowShareToast] = useState(false);

    // Initial bookmark check
    useEffect(() => {
        let mounted = true;
        const checkStatus = async () => {
            if (currentUser && isActive) {
                const status = await isBookmarked(currentUser.uid, video.id);
                if (mounted) setBookmarked(status);
            }
        };
        checkStatus();
        return () => { mounted = false; };
    }, [currentUser, video.id, isActive]);

    // View counting logic with session persistence and throttle
    useEffect(() => {
        let timer: NodeJS.Timeout;

        // Only count if active, not already counted in session, and not already counted this mount
        if (isActive && !hasCountedView && !sessionViewCache.has(video.id)) {
            timer = setTimeout(() => {
                incrementViewCount(video.id);
                sessionViewCache.add(video.id);
                setHasCountedView(true);
            }, 3000);
        }

        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [isActive, video.id, hasCountedView]);


    const toggleBookmark = useCallback(async (e?: React.MouseEvent) => {
        e?.stopPropagation();

        if (!currentUser) {
            onAuthRequired?.();
            return;
        }

        try {
            if (bookmarked) {
                await removeBookmark(currentUser.uid, video.id);
                setBookmarked(false);
            } else {
                await bookmarkVideo(currentUser.uid, video.id);
                setBookmarked(true);
            }
        } catch (error) {
            console.error("Bookmark toggle failed", error);
        }
    }, [currentUser, video.id, bookmarked, onAuthRequired]);

    const handleShare = useCallback(async (e?: React.MouseEvent) => {
        e?.stopPropagation();
        const shareUrl = `${window.location.origin}?video=${video.id}`;
        const shareData = {
            title: video.title,
            text: `Check out this karaoke video: ${video.title} by @${video.user.username}`,
            url: shareUrl,
        };

        try {
            if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(shareUrl);
                setShowShareToast(true);
                setTimeout(() => setShowShareToast(false), 2000);
            }
        } catch (err) {
            if ((err as Error).name !== 'AbortError') {
                try {
                    await navigator.clipboard.writeText(shareUrl);
                    setShowShareToast(true);
                    setTimeout(() => setShowShareToast(false), 2000);
                } catch {
                    // Fallback failed
                }
            }
        }
    }, [video]);

    return {
        bookmarked,
        toggleBookmark,
        handleShare,
        showShareToast,
        hasCountedView
    };
};
