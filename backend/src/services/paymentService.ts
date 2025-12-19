import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
    apiVersion: '2025-12-15.clover',
});

export const createCheckoutSession = async (priceId: string, customerId?: string, successUrl?: string, cancelUrl?: string) => {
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
