import Stripe from 'stripe';
import { db } from '../lib/firebase.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
    apiVersion: '2025-12-15.clover' as any, // Cast to any to avoid TS error if types are outdated
});

export const createCheckoutSession = async (priceId: string, customerId?: string, successUrl?: string, cancelUrl?: string, userId?: string) => {
    const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        payment_method_types: ['card'],
        line_items: [
            {
                price: priceId,
                quantity: 1,
            },
        ],
        customer: customerId,
        client_reference_id: userId,
        success_url: successUrl || `${process.env.FRONTEND_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl || `${process.env.FRONTEND_URL}/cancel`,
    });
    return session;
};

export const createPortalSession = async (customerId: string, returnUrl?: string) => {
    const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl || process.env.FRONTEND_URL,
    });
    return session;
};

export const getSubscription = async (subscriptionId: string) => {
    return await stripe.subscriptions.retrieve(subscriptionId);
};

export const cancelSubscription = async (subscriptionId: string) => {
    return await stripe.subscriptions.cancel(subscriptionId);
};

export const getCustomer = async (customerId: string) => {
    return await stripe.customers.retrieve(customerId);
}

export const constructEvent = (payload: string | Buffer, sig: string, endpointSecret: string) => {
    return stripe.webhooks.constructEvent(payload, sig, endpointSecret);
}

export const updateUserWithStripeCustomerId = async (userId: string, stripeCustomerId: string) => {
    await db.collection('users').doc(userId).set({
        stripeCustomerId: stripeCustomerId
    }, { merge: true });
}

export const getUserByStripeCustomerId = async (stripeCustomerId: string) => {
    const snapshot = await db.collection('users').where('stripeCustomerId', '==', stripeCustomerId).limit(1).get();
    if (snapshot.empty) {
        return null;
    }
    return snapshot.docs[0];
}

export const updateSubscriptionStatus = async (subscription: Stripe.Subscription, customerId: string) => {
    let userDoc = await getUserByStripeCustomerId(customerId);

    // If not found, log warning (user might not be linked yet if webhook arrives before completion processed? unlikely if we link on checkout completed)
    if (!userDoc) {
        console.warn(`User not found for Stripe Customer ID: ${customerId}`);
        return;
    }

    const userId = userDoc.id;

    // Simplify subscription data for Firestore
    const subAny = subscription as any;
    const subscriptionData = {
        id: subscription.id,
        status: subscription.status,
        priceId: subscription.items.data[0].price.id,
        currentPeriodEnd: new Date(subAny.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        customerId: customerId
    };

    await db.collection('users').doc(userId).collection('subscriptions').doc(subscription.id).set(subscriptionData, { merge: true });
}
