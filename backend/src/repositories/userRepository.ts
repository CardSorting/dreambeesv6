import { db } from '../lib/firebase.js';

export const fetchUserProfile = async (userId: string) => {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) {
        return null;
    }
    return { id: userDoc.id, ...userDoc.data() };
};

export const updateUserDoc = async (userId: string, data: any) => {
    await db.collection('users').doc(userId).set(data, { merge: true });
    return fetchUserProfile(userId);
};
