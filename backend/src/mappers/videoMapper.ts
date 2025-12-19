import admin from 'firebase-admin';
import { fetchUserProfile } from '../repositories/userRepository.js';
import { parseLrc } from '../utils/lrcParser.js';

export interface FeedVideo {
    id: string;
    userId: string;
    user: any;
    audioUrl: string;
    thumbnailUrl: string | null;
    title: string;
    lyrics: any[];
    scenes: any[];
    duration: number;
    viewCount: number;
    createdAt: number;
    genre: string;
}

export const mapDocumentToVideo = async (doc: admin.firestore.DocumentSnapshot): Promise<FeedVideo | null> => {
    try {
        if (!doc.exists) return null;

        const data = doc.data();
        if (!data) return null;

        // 1. Filter out invalid aspect ratios (e.g. 16:9 for mobile feed)
        // Strict filtering should be done in service/query if possible, but map acts as a safeguard
        if (data.metadata?.aspectRatio === '16:9') {
            return null;
        }

        // 2. Resolve User
        let user = data.user;
        if (!user) {
            try {
                const userProfile = await fetchUserProfile(data.userId);
                user = userProfile || {
                    id: data.userId,
                    username: 'unknown',
                    displayName: 'Unknown User',
                    avatarUrl: null,
                    bio: '',
                    createdAt: Date.now()
                };
            } catch (e) {
                console.warn(`[VideoMapper] Failed to fetch user profile for video ${doc.id} (userId: ${data.userId})`, e);
                user = { id: data.userId, displayName: 'Unknown' };
            }
        }

        // 3. Resolve Lyrics
        let lyrics = data.lyrics || [];
        if ((!lyrics.length || typeof lyrics[0] === 'string') && data.assets?.lrcContent) {
            lyrics = parseLrc(data.assets.lrcContent);
        }

        return {
            id: doc.id,
            userId: data.userId,
            user: user,
            audioUrl: data.assets?.audioUrl || '',
            thumbnailUrl: data.assets?.videoUrl || null,
            title: data.name,
            lyrics: lyrics,
            scenes: data.scenes || [],
            duration: data.metadata?.duration || 0,
            viewCount: data.viewCount || 0,
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            genre: data.metadata?.style || 'Pop'
        };
    } catch (docError) {
        console.error(`[VideoMapper] Error mapping video doc ${doc.id}:`, docError);
        return null;
    }
};
