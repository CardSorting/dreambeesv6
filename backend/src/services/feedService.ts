import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';
import { getUserProfile } from './profileService.js';
import { parseLrc } from '../utils/lrcParser.js';

interface FeedOptions {
    limit?: number;
    cursor?: string; // ID of the last document
    genre?: string;
}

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

export interface FeedResponse {
    videos: FeedVideo[];
    nextPageToken: string | null;
}

const processVideoDoc = async (doc: admin.firestore.QueryDocumentSnapshot): Promise<FeedVideo | null> => {
    try {
        const data = doc.data();

        // 1. Filter out invalid aspect ratios (e.g. 16:9 for mobile feed)
        if (data.metadata?.aspectRatio === '16:9') {
            return null;
        }

        // 2. Resolve User
        let user = data.user;
        if (!user) {
            try {
                const userProfile = await getUserProfile(data.userId);
                user = userProfile || {
                    id: data.userId,
                    username: 'unknown',
                    displayName: 'Unknown User',
                    avatarUrl: null,
                    bio: '',
                    createdAt: Date.now()
                };
            } catch (e) {
                console.warn(`[FeedService] Failed to fetch user profile for video ${doc.id} (userId: ${data.userId})`, e);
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
        console.error(`[FeedService] Error processing video doc ${doc.id}:`, docError);
        return null;
    }
};

export const getFeedVideos = async ({ limit = 10, cursor, genre }: FeedOptions): Promise<FeedResponse> => {
    try {
        const safeLimit = Math.max(1, limit);

        let accumulatedVideos: FeedVideo[] = [];
        let lastVisibleDoc: admin.firestore.DocumentSnapshot | null = null;
        let hasMore = true;

        // --- 1. Resolve Cursor ---
        if (cursor) {
            try {
                lastVisibleDoc = await db.collection('projects').doc(cursor).get();
                if (!lastVisibleDoc.exists) {
                    console.warn(`[FeedService] Cursor document ${cursor} not found. Reseting to start.`);
                    lastVisibleDoc = null;
                }
            } catch (error) {
                console.warn(`[FeedService] Error fetching cursor ${cursor}:`, error);
                lastVisibleDoc = null;
            }
        }

        // --- 2. Fetch Loop ---
        // We loop until we fill the 'limit' or run out of documents.
        // This handles cases where we filter out many documents (e.g. wrong aspect ratio).
        let iterations = 0;
        const MAX_ITERATIONS = 5;

        while (accumulatedVideos.length < safeLimit && hasMore && iterations < MAX_ITERATIONS) {
            iterations++;

            // Fetch a bit more than needed to reduce likelyhood of multiple round-trips
            const needed = safeLimit - accumulatedVideos.length;
            const batchSize = Math.max(needed, 10);

            let query = db.collection('projects')
                .where('status', '==', 'completed')
                .orderBy('createdAt', 'desc');

            if (genre && genre !== 'All') {
                const styleQuery = genre.charAt(0).toUpperCase() + genre.slice(1).toLowerCase();
                query = query.where('metadata.style', '==', styleQuery);
            }

            if (lastVisibleDoc) {
                query = query.startAfter(lastVisibleDoc);
            }

            const snapshot = await query.limit(batchSize).get();

            if (snapshot.empty) {
                hasMore = false;
                break;
            }

            // Update cursor for next iteration (if needed)
            lastVisibleDoc = snapshot.docs[snapshot.docs.length - 1];

            // Process documents in parallel
            const results = await Promise.all(snapshot.docs.map(processVideoDoc));

            // Filter and accumulate
            const validVideos = results.filter((v): v is FeedVideo => v !== null);
            accumulatedVideos.push(...validVideos);

            // Check if we exhausted the query stream in this batch
            if (snapshot.docs.length < batchSize) {
                hasMore = false;
            }
        }

        // --- 3. Prepare Response ---
        // We might have fetched more than requested due to batching
        const finalVideos = accumulatedVideos.slice(0, safeLimit);

        let nextPageToken: string | null = null;

        if (finalVideos.length > 0) {
            // New Robust Logic:
            // If we have more items (either we broke early, or we have extra in accumulated),
            // we should conceptually point to the LAST item we returned.
            // But Firestore needs the actual doc reference or snapshot to be perfectly efficient for 'startAfter'.
            // Passing the ID is supported if we resolve it again next time (which we do).

            // If we have effectively more data available:
            // Condition: 
            // 1. We knew 'hasMore' is true from the loop.
            // 2. OR we have accumulated MORE than we returned (so there are leftovers in memory we are dropping).
            const actuallyHasMore = hasMore || accumulatedVideos.length > safeLimit;

            if (actuallyHasMore) {
                nextPageToken = finalVideos[finalVideos.length - 1].id;
            }
        }

        return {
            videos: finalVideos,
            nextPageToken
        };

    } catch (error) {
        console.error('[FeedService] Critical error in getFeedVideos:', error);
        throw error;
    }
};

export const incrementViewCount = async (videoId: string) => {
    try {
        const ref = db.collection('projects').doc(videoId);
        await ref.update({
            viewCount: admin.firestore.FieldValue.increment(1)
        });
    } catch (error) {
        console.error(`[FeedService] Failed to increment view count for ${videoId}:`, error);
        // Do not throw, this is non-critical
    }
};
