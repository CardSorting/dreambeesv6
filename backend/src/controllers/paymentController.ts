import { Request, Response } from 'express';
import * as paymentService from '../services/paymentService.js';
import Stripe from 'stripe';

// Extend express Request to include user if using auth middleware
interface AuthenticatedRequest extends Request {
    user?: {
        uid: string;
        [key: string]: any;
    };
}

export const createCheckoutSession = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { priceId, customerId, successUrl, cancelUrl } = req.body;
        const userId = req.user?.uid || req.body.userId; // Fallback to body for now if auth middleware not used on this route

        if (!userId && !customerId) {
            // If we don't have a customerId, we really should have a userId to link the new customer to.
            // But valid use cases exist where we might rely on email matching later, but for this app we want explicit linking.
        }

        const session = await paymentService.createCheckoutSession(priceId, customerId, successUrl, cancelUrl, userId);
        res.json({ success: true, url: session.url, sessionId: session.id });
    } catch (error: any) {
        console.error('Error creating checkout session:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

export const createPortalSession = async (req: AuthenticatedRequest, res: Response) => {
    try {
        // If we have userId, we could look up customerId from Firestore too, but let's stick to client passing customerId or body for now
        // Ideally: const customerId = await paymentService.getCustomerIdForUser(req.user.uid);
        const { customerId, returnUrl } = req.body;
        if (!customerId) {
            return res.status(400).json({ success: false, error: 'Customer ID is required' });
        }
        const session = await paymentService.createPortalSession(customerId, returnUrl);
        res.json({ success: true, url: session.url });
    } catch (error: any) {
        console.error('Error creating portal session:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

export const getSubscriptionStatus = async (req: Request, res: Response) => {
    try {
        const { subscriptionId } = req.query;
        if (!subscriptionId) {
            return res.status(400).json({ success: false, error: 'Subscription ID is required' });
        }

        const subscription = await paymentService.getSubscription(subscriptionId as string);
        res.json({ success: true, subscription });
    } catch (error: any) {
        console.error('Error getting subscription status:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export const cancelSubscription = async (req: Request, res: Response) => {
    try {
        const { subscriptionId } = req.body;
        if (!subscriptionId) {
            return res.status(400).json({ success: false, error: 'Subscription ID is required' });
        }
        await paymentService.cancelSubscription(subscriptionId);
        res.json({ success: true });
    } catch (error: any) {
        console.error('Error cancelling subscription:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

export const handleWebhook = async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !endpointSecret) {
        return res.status(400).send('Webhook Error: Missing signature or secret');
    }

    let event: Stripe.Event;

    try {
        event = paymentService.constructEvent(req.body, sig as string, endpointSecret);
    } catch (err: any) {
        console.error(`Webhook Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    try {
        await paymentService.processWebhookEvent(event);
        res.json({ received: true });
    } catch (error: any) {
        console.error(`Error processing webhook event ${event.type}:`, error);
        // Return 500 to let Stripe retry if it's a transient error
        // Or 200 if we want to suppress retries for specific logic errors handled inside service
        res.status(500).json({ error: 'Processing failed' });
    }
};
