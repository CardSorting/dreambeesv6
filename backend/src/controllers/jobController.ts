import { Request, Response } from 'express';
import admin, { db } from '../lib/firebase.js';
import crypto from 'crypto';

/**
 * Job data structure in Firestore
 */
export interface JobDoc {
    jobId: string;
    status: 'created' | 'rendering' | 'uploaded' | 'failed';
    createdAt: admin.firestore.FieldValue;
    updatedAt: admin.firestore.FieldValue;
    requestHash: string;
    userId: string | null;
    input: any;
    result: any | null;
    error: { message: string; code?: string } | null;
}

interface CreateJobBody {
    jobId: string;
    userId?: string;
    input?: any;
}

function stableHash(obj: any) {
    const json = JSON.stringify(obj ?? null);
    return crypto.createHash('sha256').update(json).digest('hex');
}

/**
 * Idempotent "create or return" job endpoint.
 */
export const createOrReturnJob = async (req: Request, res: Response) => {
    const body = req.body as CreateJobBody;

    if (!body?.jobId || typeof body.jobId !== 'string') {
        return res.status(400).json({ error: 'jobId is required' });
    }

    const jobId = body.jobId.trim();
    const jobRef = db.collection('jobs').doc(jobId);

    const requestHash = stableHash({ userId: body.userId ?? null, input: body.input ?? null });

    try {
        const result = await db.runTransaction(async (tx) => {
            const snap = await tx.get(jobRef);

            if (snap.exists) {
                const existing = snap.data() as JobDoc;

                // Safety: detect conflicting reuse of jobId with different content
                if (existing.requestHash && existing.requestHash !== requestHash) {
                    return { kind: 'conflict' as const, existing };
                }

                return { kind: 'existing' as const, job: existing };
            }

            const now = admin.firestore.FieldValue.serverTimestamp();
            const job: JobDoc = {
                jobId,
                status: 'created',
                createdAt: now,
                updatedAt: now,
                userId: body.userId ?? null,
                requestHash,
                input: body.input ?? null,
                result: null,
                error: null,
            };

            tx.create(jobRef, job);
            return { kind: 'created' as const, job };
        });

        if (result.kind === 'conflict') {
            return res.status(409).json({
                error: 'jobId already exists with different input',
                existing: result.existing,
            });
        }

        return res.status(200).json({
            ok: true,
            kind: result.kind,
            job: result.job,
        });
    } catch (err: any) {
        console.error('Create job failed:', err);
        return res.status(500).json({ error: 'internal_error' });
    }
};

/**
 * Update job status (rendering, complete, fail)
 */
export const updateJobStatus = async (req: Request, res: Response) => {
    const { jobId } = req.params;
    const { status, result, error } = req.body;

    if (!jobId) {
        return res.status(400).json({ error: 'jobId is required' });
    }

    const allowedStatuses = ['rendering', 'uploaded', 'failed'];
    if (!status || !allowedStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
    }

    const jobRef = db.collection('jobs').doc(jobId);

    try {
        const now = admin.firestore.FieldValue.serverTimestamp();
        const update: any = {
            status,
            updatedAt: now,
        };

        if (result !== undefined) update.result = result;
        if (error !== undefined) update.error = error;

        await jobRef.update(update);

        return res.status(200).json({ ok: true, status });
    } catch (err: any) {
        console.error('Update job status failed:', err);
        if (err.code === 5) { // NOT_FOUND
            return res.status(404).json({ error: 'job_not_found' });
        }
        return res.status(500).json({ error: 'internal_error' });
    }
};
