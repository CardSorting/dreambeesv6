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
        customerId: customerId,
        items: subscription.items.data.map(item => ({
            id: item.id,
            priceId: item.price.id,
            quantity: item.quantity
        })),
        tier: getTierFromPriceId(subscription.items.data[0].price.id) // Helper to determine tier
    };

    await db.collection('users').doc(userId).collection('subscriptions').doc(subscription.id).set(subscriptionData, { merge: true });

    // Also update the main user document with the active subscription info for easier access
    if (subscription.status === 'active' || subscription.status === 'trialing') {
        const tier = getTierFromPriceId(subscription.items.data[0].price.id);
        await db.collection('users').doc(userId).set({
            subscriptionStatus: subscription.status,
            subscriptionTier: tier,
            subscriptionId: subscription.id
        }, { merge: true });
    } else {
        // If subscription is not active, we might want to downgrade/remove status on user doc, 
        // but be careful not to overwrite if they have another active sub. 
        // For now, let's just update if the ID matches what's there
        const userData = userDoc.data();
        if (userData?.subscriptionId === subscription.id) {
            await db.collection('users').doc(userId).set({
                subscriptionStatus: subscription.status,
            }, { merge: true });
        }
    }
}

const getTierFromPriceId = (priceId: string): string => {
    // Map your Stripe Price IDs to logical tiers
    // Ideally this config should be shared or env var based
    const PRICE_IDS = {
        PRO_MONTHLY: process.env.STRIPE_PRICE_PRO_MONTHLY,
        PREMIUM_MONTHLY: process.env.STRIPE_PRICE_PREMIUM_MONTHLY,
    };

    if (priceId === PRICE_IDS.PRO_MONTHLY) return 'pro';
    if (priceId === PRICE_IDS.PREMIUM_MONTHLY) return 'premium';
    return 'basic'; // Default or unknown
};

export const processWebhookEvent = async (event: Stripe.Event) => {
    const eventId = event.id;
    const eventType = event.type;

    // Idempotency check
    const eventRef = db.collection('webhookEvents').doc(eventId);
    const eventDoc = await eventRef.get();

    if (eventDoc.exists) {
        console.log(`Event ${eventId} already processed.`);
        return;
    }

    try {
        switch (eventType) {
            case 'checkout.session.completed': {
                const session = event.data.object as Stripe.Checkout.Session;
                if (session.client_reference_id && session.customer) {
                    await updateUserWithStripeCustomerId(session.client_reference_id, session.customer as string);
                }

                if (session.subscription) {
                    const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
                    const subscription = await getSubscription(subId);
                    await updateSubscriptionStatus(subscription, session.customer as string);
                }
                break;
            }
            case 'invoice.paid': {
                const invoice = event.data.object as any;
                if (invoice.subscription && invoice.customer) {
                    const subId = typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription.id;
                    const subscription = await getSubscription(subId);
                    await updateSubscriptionStatus(subscription, invoice.customer as string);
                }
                break;
            }
            case 'customer.subscription.updated':
            case 'customer.subscription.deleted': {
                const subscription = event.data.object as Stripe.Subscription;
                // customerId is on subscription.customer
                await updateSubscriptionStatus(subscription, subscription.customer as string);
                break;
            }
            case 'invoice.payment_failed': {
                const invoice = event.data.object as Stripe.Invoice;
                const customerId = invoice.customer as string;
                console.warn(`Payment failed for customer ${customerId}, invoice ${invoice.id}`);
                // Optional: Notify user or update status to 'past_due' if not already
                break;
            }
            default:
                console.log(`Unhandled event type ${eventType}`);
        }

        // Record successful processing
        await eventRef.set({
            processedAt: new Date(),
            type: eventType,
            status: 'success'
        });

    } catch (error: any) {
        console.error(`Error processing event ${eventId}:`, error);
        // Record failure if we want to track it, but maybe we want to retry?
        // If we record it here, we might block retries if we check existence first.
        // Strategy: Only record 'success' in webhookEvents. If it fails, we throw/log and let Stripe retry.
        throw error;
    }
};
