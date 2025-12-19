
import axios from 'axios';
import crypto from 'crypto';

// Configuration
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test_secret'; // You might need to set this in your .env temporarily or use the real one if you have it
const SERVER_URL = 'http://localhost:3000/api/v1/payment/webhook';

const mockEvent = {
    id: 'evt_test_webhook_' + Date.now(),
    object: 'event',
    api_version: '2025-12-15.clover',
    created: Math.floor(Date.now() / 1000),
    data: {
        object: {
            id: 'sub_test_123',
            object: 'subscription',
            application_fee_percent: null,
            billing_cycle_anchor: 1678041600,
            billing_thresholds: null,
            cancel_at: null,
            cancel_at_period_end: false,
            canceled_at: null,
            collection_method: 'charge_automatically',
            created: 1675363200,
            currency: 'usd',
            current_period_end: 1680460800,
            current_period_start: 1678041600,
            customer: 'cus_test_123',
            days_until_due: null,
            default_payment_method: 'pm_test_123',
            default_source: null,
            default_tax_rates: [],
            description: null,
            discount: null,
            ended_at: null,
            items: {
                object: 'list',
                data: [
                    {
                        id: 'si_test_123',
                        object: 'subscription_item',
                        billing_thresholds: null,
                        created: 1675363200,
                        metadata: {},
                        price: {
                            id: 'price_123_pro',
                            object: 'price',
                            active: true,
                            billing_scheme: 'per_unit',
                            created: 1675363200,
                            currency: 'usd',
                            livemode: false,
                            lookup_key: null,
                            metadata: {},
                            nickname: null,
                            product: 'prod_test_123',
                            recurring: {
                                aggregate_usage: null,
                                interval: 'month',
                                interval_count: 1,
                                usage_type: 'licensed'
                            },
                            tax_behavior: 'unspecified',
                            tiers_mode: null,
                            transform_quantity: null,
                            type: 'recurring',
                            unit_amount: 2000,
                            unit_amount_decimal: '2000'
                        },
                        quantity: 1,
                        subscription: 'sub_test_123',
                        tax_rates: []
                    }
                ],
                has_more: false,
                total_count: 1,
                url: '/v1/subscription_items?subscription=sub_test_123'
            },
            latest_invoice: 'in_test_123',
            livemode: false,
            metadata: {},
            next_pending_invoice_item_invoice: null,
            on_behalf_of: null,
            pause_collection: null,
            payment_settings: {
                payment_method_options: null,
                payment_method_types: null,
                save_default_payment_method: 'off'
            },
            pending_invoice_item_interval: null,
            pending_setup_intent: null,
            pending_update: null,
            schedule: null,
            start_date: 1675363200,
            status: 'active',
            test_clock: null,
            transfer_data: null,
            trial_end: null,
            trial_settings: {
                end_behavior: {
                    missing_payment_method: 'create_invoice'
                }
            },
            trial_start: null
        }
    },
    livemode: false,
    pending_webhooks: 1,
    request: {
        id: null,
        idempotency_key: null
    },
    type: 'customer.subscription.updated'
};

const payload = JSON.stringify(mockEvent);
const signature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');

const stripeSignature = `t=${Math.floor(Date.now() / 1000)},v1=${signature}`;

async function runVerify() {
    try {
        console.log(`Sending webhook to ${SERVER_URL}...`);
        const response = await axios.post(SERVER_URL, payload, {
            headers: {
                'Content-Type': 'application/json',
                'Stripe-Signature': stripeSignature
            }
        });

        console.log('Response Status:', response.status);
        console.log('Response Body:', response.data);

        if (response.status === 200) {
            console.log('✅ Webhook accepted successfully');
        } else {
            console.log('❌ Webhook rejected');
        }

        // In a real automated test we would also query Firestore here to check if the data was written.
        // For this manual script, checking the logs and response is a good first step.

    } catch (error: any) {
        if (error.response) {
            console.error('SERVER ERROR:', error.response.status, error.response.data);
        } else {
            console.error('NETWORK ERROR:', error.message);
        }
    }
}

runVerify();
