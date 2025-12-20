import { useState, useEffect, useRef } from 'react';
import { User, KaraokeVideo } from '../types';
import { profileService } from '../services/data/profileService';
import { useAuth } from '../hooks/useAuth';

// Module-level cache to persist across remounts
const requestCache: Record<string, number> = {};
const dataCache: Record<string, { user: User | null; videos: KaraokeVideo[]; bookmarkedVideos: KaraokeVideo[] }> = {};

export const useProfileData = (userId: string) => {
    const { user: currentUser } = useAuth();
    const [user, setUser] = useState<User | null>(null);
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [bookmarkedVideos, setBookmarkedVideos] = useState<KaraokeVideo[]>([]);
    const [loading, setLoading] = useState(true);

    // Safeguards
    const isMounted = useRef(true);

    // Track unmount
    useEffect(() => {
        console.log(`[useProfileData] Mount for user ${userId}`);
        isMounted.current = true;
        return () => {
            console.log(`[useProfileData] Unmount for user ${userId}`);
            isMounted.current = false;
        };
    }, [userId]);

    const loadContent = async () => {
        // Prevent rapid re-fetching (Global Loop safeguard)
        const now = Date.now();
        const lastFetch = requestCache[userId] || 0;

        if (now - lastFetch < 2000) { // 2 second global throttle
            console.warn(`[useProfileData] Throttled rapid refetch for user ${userId} (last fetch: ${now - lastFetch}ms ago)`);

            // Check if we have cached data to restore
            const cached = dataCache[userId];
            if (cached) {
                console.log(`[useProfileData] Restoring cached data for user ${userId}`);
                if (isMounted.current) {
                    setUser(cached.user);
                    setVideos(cached.videos);
                    setBookmarkedVideos(cached.bookmarkedVideos);
                    setLoading(false);
                }
            } else {
                if (isMounted.current) setLoading(false);
            }
            return;
        }

        requestCache[userId] = now;

        if (isMounted.current) setLoading(true);

        try {
            // Parallel fetch for speed
            const [profile, userVideos] = await Promise.all([
                profileService.getUserProfile(userId),
                profileService.getUserVideos(userId)
            ]);

            if (isMounted.current) {
                setUser(profile);
                setVideos(userVideos);

                let bookmarks: KaraokeVideo[] = [];
                if (currentUser && currentUser.uid === userId && profile) {
                    bookmarks = await profileService.getBookmarkedVideos(userId);
                    if (isMounted.current) setBookmarkedVideos(bookmarks);
                }

                // Update Cache
                dataCache[userId] = { user: profile, videos: userVideos, bookmarkedVideos: bookmarks };
            }
        } catch (err: any) {
            console.error("Failed to load profile content", err);
            if (err?.status === 429) {
                console.warn("[useProfileData] Rate limit hit. Backing off.");
            }
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    useEffect(() => {
        loadContent();
    }, [userId, currentUser?.uid]);

    return { user, videos, bookmarkedVideos, loading, refreshProfile: loadContent };
};
