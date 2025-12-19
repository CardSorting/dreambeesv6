import { db } from '../lib/firebase.js';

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
        return {
            id: doc.id,
            userId: data.userId,
            user: user,
            audioUrl: data.assets?.audioUrl || '',
            thumbnailUrl: data.assets?.videoUrl || null, // Using video URL as thumb for now if no dedicated thumb
            title: data.name,
            lyrics: [], // Parsed lyrics not stored in basic project meta usually, or need parsing
            scenes: data.scenes || [],
            duration: data.metadata?.duration || 0,
            viewCount: data.viewCount || 0,
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            genre: data.metadata?.style || 'Pop'
        };
    });
};

export const getBookmarkedVideos = async (userId: string) => {
    // Determine implementation: likely a subcollection 'bookmarks' or array in user doc
    const bookmarksSnapshot = await db.collection('users').doc(userId).collection('bookmarks').get();
    const videoIds = bookmarksSnapshot.docs.map((doc: any) => doc.id);

    if (videoIds.length === 0) return [];

    // Firestore 'in' query supports up to 10 items. For more, need standard fetching.
    // Assuming small number for now or fetching individually
    // Better: Fetch projects by IDs.
    const videos = [];
    for (const vid of videoIds) {
        const projectDoc = await db.collection('projects').doc(vid).get();
        if (projectDoc.exists) {
            const data = projectDoc.data();
            if (data) {
                // Ideally trigger a fetch for the author of this video too
                const authorProfile = await getUserProfile(data.userId);
                const user = authorProfile || {
                    id: data.userId,
                    username: 'unknown',
                    displayName: 'Unknown User',
                    avatarUrl: null,
                    bio: '',
                    createdAt: Date.now()
                };

                videos.push({
                    id: projectDoc.id,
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
                });
            }
        }
    }
    return videos;
};
