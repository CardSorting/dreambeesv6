import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';
import { getUserProfile } from './profileService.js';

interface FeedOptions {
    limit?: number;
    cursor?: string; // ID of the last document
    genre?: string;
}

export const getFeedVideos = async ({ limit = 10, cursor, genre }: FeedOptions) => {
    let query = db.collection('projects')
        .where('status', '==', 'completed')
        .orderBy('createdAt', 'desc');

    if (genre && genre !== 'All') {
        // Compound query requires index: status + metadata.style + createdAt
        // If index is missing, this will fail until created.
        query = query.where('metadata.style', '==', genre);
    }

    if (cursor) {
        const lastDoc = await db.collection('projects').doc(cursor).get();
        if (lastDoc.exists) {
            query = query.startAfter(lastDoc);
        }
    }

    const snapshot = await query.limit(limit).get();

    // Process docs
    const videos = await Promise.all(snapshot.docs.map(async (doc) => {
        const data = doc.data();

        // Fetch user - Optimally this should be cached or batched, but reusing service logic for now
        // A batched approach implies refactoring profileService or doing it here. 
        // Given existing patterns, we'll fetch individually but concurrently.
        const userProfile = await getUserProfile(data.userId);

        const user = userProfile || {
            id: data.userId,
            username: 'unknown',
            displayName: 'Unknown User',
            avatarUrl: null,
            bio: '',
            createdAt: Date.now()
        };

        return {
            id: doc.id,
            userId: data.userId,
            user: user,
            audioUrl: data.assets?.audioUrl || '',
            thumbnailUrl: data.assets?.videoUrl || null,
            title: data.name,
            lyrics: [],
            scenes: data.scenes || [],
            duration: data.metadata?.duration || 0,
            viewCount: data.viewCount || 0,
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            genre: data.metadata?.style || 'Pop'
        };
    }));

    return {
        videos,
        nextPageToken: snapshot.docs.length === limit ? snapshot.docs[snapshot.docs.length - 1].id : null
    };
};

export const incrementViewCount = async (videoId: string) => {
    const ref = db.collection('projects').doc(videoId);
    await ref.update({
        viewCount: admin.firestore.FieldValue.increment(1)
    });
};
