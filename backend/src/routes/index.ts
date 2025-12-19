import { Router } from 'express';
import geminiRoutes from './geminiRoutes.js';
import jobRoutes from './jobRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import profileRoutes from './profileRoutes.js';
import feedRoutes from './feedRoutes.js';
import projectRoutes from './projectRoutes.js';
import mediaRoutes from './mediaRoutes.js';

const router = Router();

router.use('/', mediaRoutes);
router.use('/', geminiRoutes);
router.use('/', jobRoutes);
router.use('/payment', paymentRoutes);
router.use('/profile', profileRoutes);
router.use('/feed', feedRoutes);
router.use('/projects', projectRoutes);

export default router;
