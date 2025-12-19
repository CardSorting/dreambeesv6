import React, { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';

// Replace with your actual publishable key or env variable
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_sample');

interface PlanProps {
    priceId: string;
    name: string;
    price: string;
    features: string[];
}

const SubscriptionPlan: React.FC<PlanProps> = ({ priceId, name, price, features }) => {
    const [loading, setLoading] = useState(false);

    const handleSubscribe = async () => {
        setLoading(true);
        try {
            const userId = 'CURRENT_USER_ID'; // Replace with actual user ID from auth context
            // Ideally get from context: const { user } = useAuth();

            const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/v1/payment/checkout-session`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    // 'Authorization': `Bearer ${user.token}`
                },
                body: JSON.stringify({
                    priceId,
                    userId,
                    successUrl: window.location.origin + '/success',
                    cancelUrl: window.location.origin + '/cancel',
                }),
            });

            const data = await response.json();

            if (data.url) {
                window.location.href = data.url;
            } else {
                console.error('Failed to create checkout session', data);
                alert('Failed to initiate checkout.');
            }
        } catch (error) {
            console.error('Error during checkout:', error);
            alert('An error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="border border-gray-700 rounded-lg p-6 bg-gray-800 text-white w-full max-w-sm">
            <h3 className="text-xl font-bold mb-2">{name}</h3>
            <div className="text-3xl font-bold mb-4">{price}<span className="text-sm font-normal text-gray-400">/mo</span></div>
            <ul className="mb-6 space-y-2">
                {features.map((feature, idx) => (
                    <li key={idx} className="flex items-center text-gray-300">
                        <span className="mr-2 text-green-400">✓</span> {feature}
                    </li>
                ))}
            </ul>
            <button
                onClick={handleSubscribe}
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-4 rounded transition-colors disabled:opacity-50"
            >
                {loading ? 'Processing...' : 'Subscribe'}
            </button>
        </div>
    );
};

export default SubscriptionPlan;
