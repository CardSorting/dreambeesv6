import React, { useState } from 'react';

interface ManageSubscriptionProps {
    customerId: string; // Should be retrieved from user profile
}

const ManageSubscription: React.FC<ManageSubscriptionProps> = ({ customerId }) => {
    const [loading, setLoading] = useState(false);

    const handleManage = async () => {
        if (!customerId) return;
        setLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/v1/payment/portal-session`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    customerId,
                    returnUrl: window.location.href
                }),
            });

            const data = await response.json();

            if (data.url) {
                window.location.href = data.url;
            } else {
                console.error('Failed to create portal session', data);
                alert('Failed to open billing portal.');
            }
        } catch (error) {
            console.error('Error opening portal:', error);
            alert('An error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="mt-4">
            <button
                onClick={handleManage}
                disabled={loading || !customerId}
                className="bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded transition-colors disabled:opacity-50"
            >
                {loading ? 'Loading...' : 'Manage Subscription'}
            </button>
        </div>
    );
};

export default ManageSubscription;
