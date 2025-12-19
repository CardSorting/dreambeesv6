import { useState, useEffect } from 'react';
import { getSubscriptionStatus } from '../services/payment/paymentService';
import { Subscription } from '../types';
import { useAuth } from '../hooks/useAuth';

export const useSubscription = () => {
    const { user } = useAuth();
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (user) {
            loadSubscription();
        } else {
            setSubscription(null);
            setLoading(false);
        }
    }, [user]);

    const loadSubscription = async () => {
        if (!user) return;

        setLoading(true);
        setError(null);

        try {
            const result = await getSubscriptionStatus(user.uid);

            if (result.success && result.subscription) {
                setSubscription(result.subscription);
            } else {
                setSubscription(null);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load subscription');
            setSubscription(null);
        } finally {
            setLoading(false);
        }
    };

    const isPro = subscription?.tier === 'pro' || subscription?.tier === 'premium';
    const isPremium = subscription?.tier === 'premium';
    const isActive = subscription?.status === 'active' || subscription?.status === 'trialing';

    return {
        subscription,
        loading,
        error,
        isPro,
        isPremium,
        isActive,
        refetch: loadSubscription,
    };
};

