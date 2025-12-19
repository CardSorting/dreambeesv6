// Facade for backward compatibility
// New code should import from profileService or feedService directly

import { profileService } from './profileService';
import { feedService, GENRES as FEED_GENRES } from './feedService';

export const GENRES = FEED_GENRES;

export const getUserProfile = profileService.getUserProfile;
export const getUserVideos = profileService.getUserVideos;
export const updateUserProfile = profileService.updateUserProfile;
export const getBookmarkedVideos = profileService.getBookmarkedVideos;
export const bookmarkVideo = profileService.bookmarkVideo;
export const removeBookmark = profileService.removeBookmark;
export const isBookmarked = profileService.isBookmarked;
export const isUsernameAvailable = profileService.isUsernameAvailable;

export const getVideos = feedService.getVideos;
export const incrementViewCount = feedService.incrementViewCount;
export const formatViewCount = feedService.formatViewCount;
