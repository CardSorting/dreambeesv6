import { Router } from 'express';
import { createOrReturnJob, updateJobStatus } from '../controllers/jobController.js';

const router = Router();

/**
 * @route POST /api/v1/jobs
 * @desc Create a new job or return existing one if jobId matches
 */
router.post('/jobs', createOrReturnJob);

/**
 * @route POST /api/v1/jobs/:jobId/status
 * @desc Update the status of an existing job
 */
router.post('/jobs/:jobId/status', updateJobStatus);

export default router;
