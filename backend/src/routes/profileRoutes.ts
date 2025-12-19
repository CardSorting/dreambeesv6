import { Router } from 'express';
import * as profileController from '../controllers/profileController.js';

const router = Router();

router.get('/:userId', profileController.getProfile);
router.patch('/:userId', profileController.updateProfile);
router.get('/:userId/videos', profileController.getUserVideos);
router.get('/:userId/bookmarks', profileController.getBookmarkedVideos);
router.post('/:userId/bookmarks', profileController.toggleBookmark);

export default router;
