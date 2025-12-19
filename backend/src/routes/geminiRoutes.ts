import express from 'express';
import { generateImage, generateLrc, generateStoryboard } from '../controllers/geminiController.js';
import { validate } from '../middleware/validate.js';
import { generateImageSchema, generateLrcSchema, generateStoryboardSchema } from '../schemas/geminiSchemas.js';

const router = express.Router();

router.post('/generate-image', validate(generateImageSchema), generateImage);
router.post('/generate-lrc', validate(generateLrcSchema), generateLrc);
router.post('/generate-storyboard', validate(generateStoryboardSchema), generateStoryboard);

export default router;
