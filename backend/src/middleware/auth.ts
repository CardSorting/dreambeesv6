import { Request, Response, NextFunction } from 'express';
import { auth } from '../lib/firebase.js';

/**
 * Interface to extend Express Request object with user info
 */
export interface AuthenticatedRequest extends Request {
    user?: {
        uid: string;
        email?: string;
        [key: string]: any;
    };
}

/**
 * Middleware to verify Firebase ID token and attach user to request
 */
export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Missing or invalid Authorization header' });
    }

    const idToken = authHeader.split('Bearer ')[1];

    try {
        const decodedToken = await auth.verifyIdToken(idToken);
        req.user = {
            ...decodedToken,
            uid: decodedToken.uid,
            email: decodedToken.email,
        };
        next();
    } catch (error) {
        console.error('Error verifying Firebase ID token:', error);
        return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
    }
};
