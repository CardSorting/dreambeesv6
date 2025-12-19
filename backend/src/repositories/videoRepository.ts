import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';

export const getFeedQuery = (genre?: string) => {
    let query = db.collection('projects')
        .where('status', '==', 'completed')
        .orderBy('createdAt', 'desc');

    if (genre && genre !== 'All') {
        const styleQuery = genre.charAt(0).toUpperCase() + genre.slice(1).toLowerCase();
        query = query.where('metadata.style', '==', styleQuery);
    }
    return query;
};

export const fetchVideoDoc = async (videoId: string) => {
    return db.collection('projects').doc(videoId).get();
};

export const fetchUserVideosQuery = (userId: string) => {
    return db.collection('projects')
        .where('userId', '==', userId)
        .where('status', '==', 'completed')
        .orderBy('createdAt', 'desc');
};

export const fetchVideosByIds = async (videoIds: string[]) => {
    if (videoIds.length === 0) return [];

    const refs = videoIds.map(id => db.collection('projects').doc(id));
    return db.getAll(...refs);
};

export const incrementVideoViewCount = async (videoId: string) => {
    const ref = db.collection('projects').doc(videoId);
    await ref.update({
        viewCount: admin.firestore.FieldValue.increment(1)
    });
};
