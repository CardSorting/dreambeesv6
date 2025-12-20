import { useState, useCallback, useEffect, useRef } from 'react';
import { KaraokeVideo } from '../types';
import { feedService } from '../services/data/feedService';

interface UseVideoFeedReturn {
    videos: KaraokeVideo[];
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    loadMore: () => Promise<void>;
    refresh: () => Promise<void>;
}

export const useVideoFeed = (genre: string = 'All'): UseVideoFeedReturn => {
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [nextPageToken, setNextPageToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);
    const isLoadingRef = useRef(false);


    const loadMore = useCallback(async () => {
        if (isLoadingRef.current || !hasMore) return;

        isLoadingRef.current = true;
        setLoading(true);
        try {
            const { videos: newVideos, nextPageToken: newToken } = await feedService.getVideos(nextPageToken || undefined, 10, genre);

            if (newVideos.length === 0) {
                setHasMore(false);
            } else {
                setVideos(prev => {
                    // Filter duplicates just in case
                    const existingIds = new Set(prev.map(v => v.id));
                    const uniqueNew = newVideos.filter(v => !existingIds.has(v.id));
                    return [...prev, ...uniqueNew];
                });

                // Only update token if it's different and not null (unless it's the end)
                if (newToken !== nextPageToken) {
                    setNextPageToken(newToken);
                } else if (!newToken) {
                    setHasMore(false);
                }
            }
        } catch (err) {
            setError('Failed to load videos');
            console.error(err);
        } finally {
            isLoadingRef.current = false;
            setLoading(false);
        }
    }, [genre, nextPageToken, hasMore]);

    const refresh = useCallback(async () => {
        if (isLoadingRef.current) return;

        isLoadingRef.current = true;
        setLoading(true);
        setHasMore(true);
        setNextPageToken(null);
        // setVideos([]); // Optional: keep old videos while loading for smoother UX

        try {
            const { videos: newVideos, nextPageToken: newToken } = await feedService.getVideos(undefined, 10, genre);
            setVideos(newVideos);
            setNextPageToken(newToken);
            if (newVideos.length === 0) setHasMore(false);
        } catch (err) {
            setError('Failed to refresh feed');
        } finally {
            isLoadingRef.current = false;
            setLoading(false);
        }
    }, [genre]);


    // Initial load
    useEffect(() => {
        refresh();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [genre]);

    return {
        videos,
        loading,
        error,
        hasMore,
        loadMore,
        refresh
    };
};
