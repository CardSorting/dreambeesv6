import { Router } from 'express';
import * as mediaController from '../controllers/mediaController.js';
import { validate } from '../middleware/validate.js';
import { uploadMediaSchema, getUploadUrlSchema } from '../schemas/mediaSchemas.js';

const router = Router();

router.post('/upload-media', validate(uploadMediaSchema), mediaController.uploadMedia);
router.post('/get-upload-url', validate(getUploadUrlSchema), mediaController.getUploadUrl);

export default router;
