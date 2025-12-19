import { Request, Response } from 'express';
import * as profileService from '../services/profileService.js';
import { sendSuccess, sendError } from '../utils/ApiResponse.js';

export const getProfile = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const profile = await profileService.getUserProfile(userId);
        sendSuccess(res, profile);
    } catch (error: any) {
        console.error(`Error fetching profile for ${req.params.userId}:`, error);
        sendError(res, error.errorCode || 'PROFILE_FETCH_FAILED', error.message);
    }
};

export const updateProfile = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const data = req.body;
        const updatedProfile = await profileService.updateUserProfile(userId, data);
        sendSuccess(res, updatedProfile);
    } catch (error: any) {
        console.error('Error updating profile:', error);
        sendError(res, error.errorCode || 'PROFILE_UPDATE_FAILED', error.message);
    }
};

export const getUserVideos = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const videos = await profileService.getUserVideos(userId);
        sendSuccess(res, videos);
    } catch (error: any) {
        console.error('Error fetching user videos:', error);
        sendError(res, error.errorCode || 'VIDEOS_FETCH_FAILED', error.message);
    }
};

export const getBookmarkedVideos = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const videos = await profileService.getBookmarkedVideos(userId);
        sendSuccess(res, videos);
    } catch (error: any) {
        console.error('Error fetching bookmarks:', error);
        sendError(res, error.errorCode || 'BOOKMARKS_FETCH_FAILED', error.message);
    }
};

export const toggleBookmark = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const { videoId } = req.body;
        const result = await profileService.toggleBookmark(userId, videoId);
        sendSuccess(res, result);
    } catch (error: any) {
        console.error('Error toggling bookmark:', error);
        sendError(res, error.errorCode || 'BOOKMARK_TOGGLE_FAILED', error.message);
    }
};

