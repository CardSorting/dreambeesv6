import { Request, Response } from 'express';
import * as paymentService from '../services/paymentService.js';

export const createCheckoutSession = async (req: Request, res: Response) => {
    try {
        const { priceId, customerId, successUrl, cancelUrl } = req.body;
        // User authentication check should be done via middleware before here
        // If customerId is provided, we assume it's valid or we let Stripe handle it.
        // In a real app, we'd map our internal userId to stripeCustomerId.

        const session = await paymentService.createCheckoutSession(priceId, customerId, successUrl, cancelUrl);
        res.json({ success: true, url: session.url, sessionId: session.id });
    } catch (error: any) {
        console.error('Error creating checkout session:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

export const createPortalSession = async (req: Request, res: Response) => {
    try {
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

    let event;

    try {
        event = paymentService.constructEvent(req.body, sig as string, endpointSecret);
    } catch (err: any) {
        console.error(`Webhook Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    switch (event.type) {
        case 'checkout.session.completed':
            const session = event.data.object;
            // Fulfill the purchase...
            console.log('Checkout Session Completed:', session);
            break;
        case 'invoice.paid':
            const invoice = event.data.object;
            // Continue to provision the subscription as payments continue to be made.
            // Store the status in your database and grant access to the customer.
            console.log('Invoice Paid:', invoice);
            break;
        case 'customer.subscription.deleted':
            const subscription = event.data.object;
            // Revoke access to the product
            console.log('Subscription Deleted:', subscription);
            break;
        default:
            // Unexpected event type
            console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
};
