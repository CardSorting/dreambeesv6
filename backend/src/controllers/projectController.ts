import { Request, Response } from 'express';
import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';
import { getUserProfile } from '../services/profileService.js';

export const createProject = async (req: Request, res: Response) => {
    try {
        const { userId, name, videoUrl, style, aspectRatio, duration, lrcContent, scenes } = req.body;

        if (!userId || !videoUrl) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Fetch user profile for denormalization
        const userProfile = await getUserProfile(userId) as any;

        const userStub = userProfile ? {
            id: userProfile.id,
            username: userProfile.username,
            displayName: userProfile.displayName,
            avatarUrl: userProfile.avatarUrl,
            // bio: userProfile.bio, // Optional, maybe keep it minimal
            createdAt: userProfile.createdAt
        } : {
            id: userId,
            username: 'unknown',
            displayName: 'Unknown User',
            avatarUrl: null,
            createdAt: admin.firestore.Timestamp.now()
        };

        const newProject = {
            userId,
            name: name || `Video ${new Date().toLocaleDateString()}`,
            status: 'completed',
            assets: {
                videoUrl,
                audioUrl: '',
                lrcContent: lrcContent || ''
            },
            metadata: {
                style: style || 'Cinematic',
                aspectRatio: aspectRatio || '16:9',
                duration: duration || 0
            },
            scenes: scenes || [],
            lyrics: [], // We rely on parsing lrcContent on read, or we could parse here. For now, empty array as placeholder or let service handle it.
            // Actually, let's keep it empty and let the service parse from assets.lrcContent to ensure single source of truth.
            user: userStub, // Denormalized User Data
            viewCount: 0,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        const docRef = await db.collection('projects').add(newProject);

        res.status(201).json({ id: docRef.id, ...newProject });

    } catch (error: any) {
        console.error('Error creating project:', error);
        res.status(500).json({ error: error.message });
    }
};
