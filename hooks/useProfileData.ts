import { useState, useEffect } from 'react';
import { User, KaraokeVideo } from '../types';
import { profileService } from '../services/data/profileService';
import { useAuth } from '../hooks/useAuth';

export const useProfileData = (userId: string) => {
    const { user: currentUser } = useAuth();
    const [user, setUser] = useState<User | null>(null);
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [bookmarkedVideos, setBookmarkedVideos] = useState<KaraokeVideo[]>([]);
    const [loading, setLoading] = useState(true);

    const loadContent = async () => {
        setLoading(true);
        try {
            // Parallel fetch for speed
            const [profile, userVideos] = await Promise.all([
                profileService.getUserProfile(userId),
                profileService.getUserVideos(userId)
            ]);

            setUser(profile);
            setVideos(userVideos);

            if (currentUser && currentUser.uid === userId && profile) {
                const bookmarks = await profileService.getBookmarkedVideos(userId);
                setBookmarkedVideos(bookmarks);
            }
        } catch (err) {
            console.error("Failed to load profile content", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadContent();
    }, [userId, currentUser?.uid]);

    return { user, videos, bookmarkedVideos, loading, refreshProfile: loadContent };
};
