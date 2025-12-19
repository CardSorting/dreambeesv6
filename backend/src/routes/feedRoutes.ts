import { Router } from 'express';
import * as feedController from '../controllers/feedController.js';

const router = Router();

router.get('/', feedController.getFeed);
router.post('/view/:videoId', feedController.trackView);

export default router;
