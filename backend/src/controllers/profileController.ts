import { Request, Response } from 'express';
import * as profileService from '../services/profileService.js';

export const getProfile = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const profile = await profileService.getUserProfile(userId);
        if (!profile) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(profile);
    } catch (error: any) {
        console.error('Error fetching profile:', error);
        res.status(500).json({ error: error.message });
    }
};

export const updateProfile = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const data = req.body;
        // In a real app, verify req.user.uid === userId
        const updatedProfile = await profileService.updateUserProfile(userId, data);
        res.json(updatedProfile);
    } catch (error: any) {
        console.error('Error updating profile:', error);
        res.status(500).json({ error: error.message });
    }
};

export const getUserVideos = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const videos = await profileService.getUserVideos(userId);
        res.json(videos);
    } catch (error: any) {
        console.error('Error fetching user videos:', error);
        res.status(500).json({ error: error.message });
    }
};

export const getBookmarkedVideos = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const videos = await profileService.getBookmarkedVideos(userId);
        res.json(videos);
    } catch (error: any) {
        console.error('Error fetching bookmarks:', error);
        res.status(500).json({ error: error.message });
    }
};

export const toggleBookmark = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const { videoId } = req.body;

        // In a real app, strict auth check: req.user.uid === userId

        const result = await profileService.toggleBookmark(userId, videoId);
        res.json(result);
    } catch (error: any) {
        console.error('Error toggling bookmark:', error);
        res.status(500).json({ error: error.message });
    }
};

