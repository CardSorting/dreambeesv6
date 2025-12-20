import './env.js';

export const config = {
    port: process.env.PORT || 3001,
    nodeEnv: process.env.NODE_ENV || 'development',
    frontendUrl: process.env.FRONTEND_URL,

    firebase: {
        projectId: process.env.FIREBASE_PROJECT_ID,
        credentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS,
    },

    b2: {
        endpoint: process.env.B2_ENDPOINT,
        region: process.env.B2_REGION || 'us-east-005',
        bucket: process.env.B2_BUCKET,
        keyId: process.env.B2_KEY_ID,
        appKey: process.env.B2_APP_KEY,
        publicUrl: process.env.B2_PUBLIC_URL || process.env.B2_PUBLIC_URL_PREFIX,
    },

    stripe: {
        secretKey: process.env.STRIPE_SECRET_KEY,
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
        prices: {
            basic: process.env.STRIPE_PRICE_BASIC_MONTHLY,
            premium: process.env.STRIPE_PRICE_PREMIUM_MONTHLY,
            pro: process.env.STRIPE_PRICE_PRO_MONTHLY,
        }
    },

    gemini: {
        apiKey: process.env.API_KEY || process.env.GEMINI_API_KEY,
    },

    fal: {
        key: process.env.FAL_KEY
    }
};

// Validation
const requiredB2 = ['endpoint', 'bucket', 'keyId', 'appKey'];
for (const key of requiredB2) {
    if (!config.b2[key as keyof typeof config.b2]) {
        console.warn(`Warning: B2_${key.toUpperCase()} is missing from environment`);
    }
}

if (!config.gemini.apiKey) {
    console.warn('Warning: Gemini API Key is missing from environment');
}

if (!process.env.FAL_KEY) {
    console.warn('Warning: FAL_KEY is missing from environment');
}
