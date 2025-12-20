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

    // Safety refs
    const isMounted = React.useRef(false);
    const toastTimerRef = React.useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    // Initial bookmark check
    useEffect(() => {
        const checkStatus = async () => {
            if (currentUser && isActive) {
                try {
                    const status = await isBookmarked(currentUser.uid, video.id);
                    if (isMounted.current) setBookmarked(status);
                } catch (err) {
                    console.warn('Failed to check bookmark status', err);
                }
            }
        };
        checkStatus();
    }, [currentUser, video.id, isActive]);

    // View counting logic with session persistence and throttle
    useEffect(() => {
        let timer: NodeJS.Timeout;

        // Only count if active, not already counted in session, and not already counted this mount
        if (isActive && !hasCountedView && !sessionViewCache.has(video.id)) {
            timer = setTimeout(() => {
                // Double check mount status before side effects
                if (isMounted.current) {
                    incrementViewCount(video.id).catch(err => console.error("View count failed", err));
                    sessionViewCache.add(video.id);
                    setHasCountedView(true);
                }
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
                if (isMounted.current) setBookmarked(false);
            } else {
                await bookmarkVideo(currentUser.uid, video.id);
                if (isMounted.current) setBookmarked(true);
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

        const showToast = () => {
            if (!isMounted.current) return;
            setShowShareToast(true);

            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            toastTimerRef.current = setTimeout(() => {
                if (isMounted.current) setShowShareToast(false);
            }, 2000);
        };

        try {
            if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(shareUrl);
                showToast();
            }
        } catch (err) {
            if ((err as Error).name !== 'AbortError') {
                try {
                    await navigator.clipboard.writeText(shareUrl);
                    showToast();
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
