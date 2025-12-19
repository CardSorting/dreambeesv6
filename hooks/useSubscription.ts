import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Subscription } from '../types';
import { useAuth } from '../hooks/useAuth';

export const useSubscription = () => {
    const { user } = useAuth();
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let unsubscribe: () => void;

        if (user) {
            setLoading(true);
            const userRef = doc(db, 'users', user.uid);

            unsubscribe = onSnapshot(userRef, (docSnap) => {
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    // Check if user has subscription data
                    if (data.subscriptionTier && data.subscriptionStatus) {
                        setSubscription({
                            id: data.subscriptionId || data.stripeSubscriptionId,
                            userId: user.uid,
                            status: data.subscriptionStatus,
                            tier: data.subscriptionTier,
                            currentPeriodStart: 0, // Not currently tracked in denormalized data
                            currentPeriodEnd: data.currentPeriodEnd?.toMillis() || 0,
                            cancelAtPeriodEnd: data.cancelAtPeriodEnd || false,
                            stripeSubscriptionId: data.stripeSubscriptionId,
                            stripeCustomerId: data.stripeCustomerId
                        });
                    } else {
                        setSubscription(null);
                    }
                } else {
                    setSubscription(null);
                }
                setLoading(false);
            }, (err) => {
                console.error("Subscription listener error:", err);
                setError("Failed to listen for subscription updates");
                setLoading(false);
            });
        } else {
            setSubscription(null);
            setLoading(false);
        }

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [user]);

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
        refetch: async () => { console.log("Realtime subscription updates enabled"); },
    };
};

