import { Request, Response } from 'express';
import { db } from '../lib/firebase.js';
import admin from 'firebase-admin';
import { getUserProfile } from '../services/profileService.js';
import { sendSuccess, sendError } from '../utils/ApiResponse.js';
import { AppError } from '../utils/AppError.js';

export const createProject = async (req: Request, res: Response) => {
    try {
        const { userId, name, videoUrl, style, aspectRatio, duration, lrcContent, scenes } = req.body;

        if (!userId || !videoUrl) {
            throw AppError.badRequest('Missing required fields: userId and videoUrl');
        }

        // Fetch user profile for denormalization
        const userProfile = await getUserProfile(userId) as any;

        const userStub = userProfile ? {
            id: userProfile.id,
            username: userProfile.username,
            displayName: userProfile.displayName,
            avatarUrl: userProfile.avatarUrl,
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
            lyrics: [],
            user: userStub,
            viewCount: 0,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        const docRef = await db.collection('projects').add(newProject);

        sendSuccess(res, { id: docRef.id, ...newProject }, 201);

    } catch (error: any) {
        console.error('Error creating project:', error);
        sendError(res, error.errorCode || 'PROJECT_CREATION_FAILED', error.message, error.statusCode || 500);
    }
};
