import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';
import { getUserProfile } from './profileService.js';
import { parseLrc } from '../utils/lrcParser.js';

interface FeedOptions {
    limit?: number;
    cursor?: string; // ID of the last document
    genre?: string;
}

export const getFeedVideos = async ({ limit = 10, cursor, genre }: FeedOptions) => {
    try {
        // Ensure limit is valid and positive
        const safeLimit = Math.max(1, limit);

        let query = db.collection('projects')
            .where('status', '==', 'completed')
            .orderBy('createdAt', 'desc');

        if (genre && genre !== 'All') {
            const styleQuery = genre.charAt(0).toUpperCase() + genre.slice(1).toLowerCase();
            query = query.where('metadata.style', '==', styleQuery);
        }

        if (cursor) {
            try {
                const lastDoc = await db.collection('projects').doc(cursor).get();
                if (lastDoc.exists) {
                    query = query.startAfter(lastDoc);
                } else {
                    console.warn(`Cursor document ${cursor} not found, ignoring cursor.`);
                }
            } catch (cursorError) {
                console.warn(`Invalid cursor format or error fetching cursor ${cursor}:`, cursorError);
                // Fallback: ignore cursor and fetch from start, or could throw invalid param error
            }
        }

        const snapshot = await query.limit(safeLimit).get();

        // Process docs
        const videos = await Promise.all(snapshot.docs.map(async (doc) => {
            try {
                const data = doc.data();

                // Filter out 16:9 videos
                if (data.metadata?.aspectRatio === '16:9') {
                    return null;
                }

                let user = data.user;

                if (!user) {
                    // Fallback for legacy data without denormalized user
                    const userProfile = await getUserProfile(data.userId);
                    user = userProfile || {
                        id: data.userId,
                        username: 'unknown',
                        displayName: 'Unknown User',
                        avatarUrl: null,
                        bio: '',
                        createdAt: Date.now()
                    };
                }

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
                console.error(`Error processing video doc ${doc.id}:`, docError);
                return null; // Return null and filter out later
            }
        }));

        const validVideos = videos.filter(v => v !== null) as any[];

        // Safety check: ensure we actually have docs before trying to access the last one
        const nextPageToken = (snapshot.docs.length === safeLimit && snapshot.docs.length > 0)
            ? snapshot.docs[snapshot.docs.length - 1].id
            : null;

        return {
            videos: validVideos,
            nextPageToken
        };
    } catch (error) {
        console.error('Error in getFeedVideos service:', error);
        throw error; // Re-throw to be handled by controller
    }
};

export const incrementViewCount = async (videoId: string) => {
    const ref = db.collection('projects').doc(videoId);
    await ref.update({
        viewCount: admin.firestore.FieldValue.increment(1)
    });
};
