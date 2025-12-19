import { Router } from 'express';
import * as mediaController from '../controllers/mediaController.js';
import { validate } from '../middleware/validate.js';
import { uploadMediaSchema } from '../schemas/mediaSchemas.js';

const router = Router();

router.post('/upload-media', validate(uploadMediaSchema), mediaController.uploadMedia);

export default router;
