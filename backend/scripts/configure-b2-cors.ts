import { S3Client, PutBucketCorsCommand } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
// Try loading from current directory (backend/)
dotenv.config();

// If vars are missing, try loading from parent root (if running from backend/)
if (!process.env.B2_ENDPOINT) {
    dotenv.config({ path: path.join(process.cwd(), '../.env') });
}

const B2_ENDPOINT = process.env.B2_ENDPOINT;
const B2_REGION = process.env.B2_REGION;
const B2_BUCKET = process.env.B2_BUCKET;
const B2_KEY_ID = process.env.B2_KEY_ID;
const B2_APP_KEY = process.env.B2_APP_KEY;

if (!B2_ENDPOINT || !B2_REGION || !B2_BUCKET || !B2_KEY_ID || !B2_APP_KEY) {
    console.error('Missing required environment variables for B2 configuration.');
    console.error('Ensure B2_ENDPOINT, B2_REGION, B2_BUCKET, B2_KEY_ID, and B2_APP_KEY are set.');
    process.exit(1);
}

const s3Client = new S3Client({
    endpoint: B2_ENDPOINT,
    region: B2_REGION,
    credentials: {
        accessKeyId: B2_KEY_ID,
        secretAccessKey: B2_APP_KEY,
    },
});

const configureCors = async () => {
    console.log(`Configuring CORS for bucket: ${B2_BUCKET}`);

    const command = new PutBucketCorsCommand({
        Bucket: B2_BUCKET,
        CORSConfiguration: {
            CORSRules: [
                {
                    AllowedHeaders: ['*'],
                    AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD', 'DELETE'],
                    AllowedOrigins: ['*'], // Allow all origins for development/production flexibility
                    ExposeHeaders: ['ETag', 'Date', 'Content-Length', 'Content-Type'],
                    MaxAgeSeconds: 3600,
                },
            ],
        },
    });

    try {
        await s3Client.send(command);
        console.log('Successfully configured CORS for bucket.');
    } catch (error) {
        console.error('Error configuring CORS:', error);
    }
};

configureCors();
