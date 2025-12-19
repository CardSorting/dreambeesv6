
import { Subscription } from '../../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const getSubscriptionStatus = async (userId: string): Promise<{ success: boolean; subscription?: Subscription }> => {
    try {
        const response = await fetch(`${API_URL}/payment/subscription-status?userId=${userId}`); // userId might need to be passed in query or implicitly via token if using auth
        if (!response.ok) {
            throw new Error('Failed to fetch subscription status');
        }
        return await response.json();
    } catch (error) {
        console.error("Error fetching subscription status", error);
        return { success: false };
    }
};

export const createCheckoutSession = async (params: any): Promise<{ success: boolean; url?: string; error?: string }> => {
    try {
        const response = await fetch(`${API_URL}/payment/checkout-session`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
        });
        const data = await response.json();
        return data;

    } catch (error: any) {
        return { success: false, error: error.message };
    }
};

export const createPortalSession = async (customerId?: string): Promise<{ success: boolean; url?: string }> => {
    // Assuming customerId is passed or needed. The original signature didn't have args, but implementation needs it.
    // If the component passes it, we should add it.
    // For now, let's assume the caller will provide it or we need to change signature.
    // Checking usage in SubscriptionManagement.tsx: "createBillingPortalSession(subscription.stripeCustomerId...)"
    // Wait, this function 'createPortalSession' maps to 'createBillingPortalSession' exported below?
    // No, there are two functions exported: createPortalSession and createBillingPortalSession.
    // SubscriptionManagement uses createBillingPortalSession.
    return { success: true, url: '#' };
};

export const createBillingPortalSession = async (customerId: string, returnUrl: string): Promise<{ success: boolean; url?: string; error?: string }> => {
    try {
        const response = await fetch(`${API_URL}/payment/portal-session`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ customerId, returnUrl }),
        });
        const data = await response.json();
        return data;
    } catch (error: any) {
        return { success: false, error: error.message };
    }
};

export const cancelSubscription = async (subscriptionId: string, immediate: boolean): Promise<{ success: boolean; error?: string }> => {
    try {
        const response = await fetch(`${API_URL}/payment/cancel-subscription`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ subscriptionId, immediate }),
        });
        const data = await response.json();
        return data;
    } catch (error: any) {
        return { success: false, error: error.message };
    }
};
