import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';

const router = Router();

router.post('/', projectController.createProject);

export default router;
