import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';
import { fetchUserProfile, updateUserDoc } from '../repositories/userRepository.js';
import { fetchUserVideosQuery, fetchVideosByIds } from '../repositories/videoRepository.js';
import { mapDocumentToVideo, FeedVideo } from '../mappers/videoMapper.js';

export const getUserProfile = async (userId: string) => {
    const profile = await fetchUserProfile(userId);
    if (!profile) {
        // Return a default stub for users who have no profile document yet
        // This avoids "Artist not found" errors in the UI
        return {
            id: userId,
            username: `artist_${userId.substring(0, 5)}`,
            displayName: 'Dream Artist',
            avatarUrl: null,
            bio: 'Creative soul on DreamBees',
            createdAt: Date.now(),
            isStub: true
        };
    }
    return profile;
};


export const updateUserProfile = async (userId: string, data: any) => {
    return updateUserDoc(userId, data);
};

export const getUserVideos = async (userId: string): Promise<FeedVideo[]> => {
    // 1. Get Query from Repository
    const query = fetchUserVideosQuery(userId);
    const snapshot = await query.get();

    // 2. Map using standard Mapper
    const videos = await Promise.all(snapshot.docs.map(mapDocumentToVideo));

    // 3. Filter nulls
    return videos.filter((v): v is FeedVideo => v !== null);
};

export const getBookmarkedVideos = async (userId: string): Promise<FeedVideo[]> => {
    const bookmarksSnapshot = await db.collection('users').doc(userId).collection('bookmarks').orderBy('createdAt', 'desc').get();
    const videoIds = bookmarksSnapshot.docs.map((doc: any) => doc.id);

    if (videoIds.length === 0) return [];

    // 1. Fetch Docs specific to Bookmarks via Repository
    const projectDocs = await fetchVideosByIds(videoIds);

    // 2. Map using standard Mapper
    // Note: This relies on the mapper's internal user fetching if denormalized user is missing.
    // This is cleaner than the previous complex batch pre-fetching, at the cost of potential N+1 if data is old.
    // Given the architecture goal, this modularity is preferred.
    const videos = await Promise.all(projectDocs.map(mapDocumentToVideo));

    return videos.filter((v): v is FeedVideo => v !== null);
};

export const toggleBookmark = async (userId: string, videoId: string) => {
    const bookmarkRef = db.collection('users').doc(userId).collection('bookmarks').doc(videoId);
    const doc = await bookmarkRef.get();

    if (doc.exists) {
        await bookmarkRef.delete();
        return { isBookmarked: false };
    } else {
        await bookmarkRef.set({
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        return { isBookmarked: true };
    }
};
