import { db } from '../lib/firebase';
import {
    collection,
    addDoc,
    serverTimestamp
} from 'firebase/firestore';
import { Project, Scene } from '../types';

const PROJECTS_REF = 'projects';

export const createProject = async (
    userId: string,
    name: string,
    videoUrl: string,
    metadata: {
        style: string;
        aspectRatio: '16:9' | '9:16';
        duration: number;
    },
    assets: {
        audioUrl?: string; // We might want to store audio too later
        lrcContent?: string;
    },
    scenes: Scene[]
): Promise<Project> => {
    const projectRef = collection(db, PROJECTS_REF);

    // Clean scenes for storage (remove potentially large unused data if any)
    const cleanScenes = scenes.map(s => ({
        id: s.id,
        time: s.time,
        description: s.description,
        prompt: s.prompt,
        imageUrl: s.imageUrl,
        status: s.status
    }));

    const newProject = {
        userId,
        name,
        status: 'completed', // Since we only save after generation is done
        metadata,
        assets: {
            ...assets,
            videoUrl
        },
        scenes: cleanScenes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };

    // @ts-ignore - TS doesn't like serverTimestamp for generic Date types sometimes
    const docRef = await addDoc(projectRef, newProject);

    return {
        id: docRef.id,
        ...newProject,
        createdAt: new Date(), // optimistically return Date
        updatedAt: new Date()
    } as Project;
};
