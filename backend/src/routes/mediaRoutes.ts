import { Router } from 'express';
import * as mediaController from '../controllers/mediaController.js';
import { validate } from '../middleware/validate.js';
import { uploadMediaSchema, getUploadUrlSchema } from '../schemas/mediaSchemas.js';
import multer from 'multer';

import { B2StorageEngine } from '../lib/B2StorageEngine.js';

const router = Router();

router.post('/upload-media', validate(uploadMediaSchema), mediaController.uploadMedia);
router.post('/get-upload-url', validate(getUploadUrlSchema), mediaController.getUploadUrl);

// Proxy upload route (Streaming directly to B2)
const upload = multer({
    storage: new B2StorageEngine({ folder: 'uploads' }),
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});
router.post('/upload-proxy', upload.single('file'), mediaController.uploadMediaProxy);
router.get('/image-proxy', mediaController.proxyImage);

export default router;
