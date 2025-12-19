import { db } from '../lib/firebase';
import {
    collection,
    addDoc,
    doc,
    getDoc,
    getDocs,
    updateDoc,
    query,
    where,
    serverTimestamp,
    arrayUnion,
    arrayRemove,
    documentId
} from 'firebase/firestore';
import { Collection, Project } from '../types';

const COLLECTIONS_REF = 'collections';
const PROJECTS_REF = 'projects';

export const getOrCreateUserGallery = async (userId: string): Promise<Collection> => {
    const q = query(
        collection(db, COLLECTIONS_REF),
        where("userId", "==", userId),
        where("isDefault", "==", true) // Optional: explicit flag for the main gallery
    );

    const querySnapshot = await getDocs(q);

    // If gallery exists, return it (return the first one found if multiple for some reason)
    if (!querySnapshot.empty) {
        const doc = querySnapshot.docs[0];
        return { id: doc.id, ...doc.data() } as Collection;
    }

    // Fallback: check if ANY collection exists (legacy support)
    const legacyQ = query(
        collection(db, COLLECTIONS_REF),
        where("userId", "==", userId)
    );
    const legacySnapshot = await getDocs(legacyQ);
    if (!legacySnapshot.empty) {
        const doc = legacySnapshot.docs[0];
        return { id: doc.id, ...doc.data() } as Collection;
    }

    // Create new default gallery
    const collectionRef = collection(db, COLLECTIONS_REF);
    const newCollection = {
        userId,
        name: 'My Gallery',
        description: 'My generated videos',
        projectIds: [],
        isPublic: false,
        isDefault: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collectionRef, newCollection);
    return { id: docRef.id, ...newCollection } as Collection;
};

export const getProjectsFromIds = async (projectIds: string[]): Promise<Project[]> => {
    if (!projectIds || projectIds.length === 0) return [];

    // Firestore 'in' query is limited to 10 items. 
    // For production app, we would batch this or fetch individual docs if many.
    // For now, we'll fetch in batches of 10.
    const chunks = [];
    for (let i = 0; i < projectIds.length; i += 10) {
        chunks.push(projectIds.slice(i, i + 10));
    }

    const projects: Project[] = [];

    for (const chunk of chunks) {
        const q = query(
            collection(db, PROJECTS_REF),
            where(documentId(), 'in', chunk)
        );
        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
            projects.push({ id: doc.id, ...doc.data() } as Project);
        });
    }

    return projects;
};

export const getUserGallery = async (userId: string): Promise<Collection | null> => {
    return getOrCreateUserGallery(userId);
};

export const addToGallery = async (userId: string, projectId: string) => {
    const gallery = await getOrCreateUserGallery(userId);
    const docRef = doc(db, COLLECTIONS_REF, gallery.id);
    await updateDoc(docRef, {
        projectIds: arrayUnion(projectId),
        updatedAt: serverTimestamp()
    });
};

export const removeFromGallery = async (userId: string, projectId: string) => {
    const gallery = await getOrCreateUserGallery(userId);
    const docRef = doc(db, COLLECTIONS_REF, gallery.id);
    await updateDoc(docRef, {
        projectIds: arrayRemove(projectId),
        updatedAt: serverTimestamp()
    });
};
