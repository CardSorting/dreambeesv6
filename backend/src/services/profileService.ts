import { db } from '../lib/firebase.js'; // Ensure .js extension for local relative imports in Node if needed, or matched project style
import admin from 'firebase-admin';

export const getUserProfile = async (userId: string) => {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) {
        return null;
    }
    return { id: userDoc.id, ...userDoc.data() };
};

export const updateUserProfile = async (userId: string, data: any) => {
    await db.collection('users').doc(userId).set(data, { merge: true });
    const updated = await db.collection('users').doc(userId).get();
    return { id: updated.id, ...updated.data() };
};

import { parseLrc } from '../utils/lrcParser.js';

export const getUserVideos = async (userId: string) => {
    const projectsSnapshot = await db.collection('projects')
        .where('userId', '==', userId)
        .where('status', '==', 'completed')
        .orderBy('createdAt', 'desc')
        .get();

    // Fetch user details for the 'user' field in KaraokeVideo
    const userProfile = await getUserProfile(userId);
    const user = userProfile || {
        id: userId,
        username: 'unknown',
        displayName: 'Unknown User',
        avatarUrl: null,
        bio: '',
        createdAt: Date.now()
    };

    return projectsSnapshot.docs.map((doc: any) => {
        const data = doc.data();
        let lyrics = data.lyrics || [];
        // If lyrics is empty or not in expected format, try parsing from lrcContent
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
    });
};

export const getBookmarkedVideos = async (userId: string) => {
    const bookmarksSnapshot = await db.collection('users').doc(userId).collection('bookmarks').orderBy('createdAt', 'desc').get();
    const videoIds = bookmarksSnapshot.docs.map((doc: any) => doc.id);

    if (videoIds.length === 0) return [];

    // Use getAll for efficient batch fetching
    const refs = videoIds.map(id => db.collection('projects').doc(id));
    const projectDocs = await db.getAll(...refs);

    // Fetch unique authors
    const authorIds = new Set<string>();
    projectDocs.forEach(doc => {
        if (doc.exists) authorIds.add(doc.data()!.userId);
    });

    const authorsMap = new Map<string, any>();
    if (authorIds.size > 0) {
        // Fetch all authors. If too many, might need batching, but fine for now.
        const authorRefs = Array.from(authorIds).map(id => db.collection('users').doc(id));
        const authorDocs = await db.getAll(...authorRefs);
        authorDocs.forEach(doc => {
            if (doc.exists) authorsMap.set(doc.id, doc.data());
        });
    }

    return projectDocs
        .filter(doc => doc.exists)
        .map(doc => {
            const data = doc.data()!;
            const authorData = authorsMap.get(data.userId) || {};

            const user = {
                id: data.userId,
                username: authorData.username || 'unknown',
                displayName: authorData.displayName || 'Unknown User',
                avatarUrl: authorData.avatarUrl || null,
                bio: authorData.bio || '',
                createdAt: authorData.createdAt?.toMillis ? authorData.createdAt.toMillis() : Date.now()
            };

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
        });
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
