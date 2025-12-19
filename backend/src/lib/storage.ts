import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { randomUUID } from 'crypto';

const getB2Client = () => {
    const endpoint = process.env.B2_ENDPOINT;
    const region = process.env.B2_REGION || 'us-west-004';
    const accessKeyId = process.env.B2_KEY_ID;
    const secretAccessKey = process.env.B2_APP_KEY;

    if (!endpoint || !accessKeyId || !secretAccessKey) {
        throw new Error('Backblaze B2 credentials not configured (B2_ENDPOINT, B2_KEY_ID, B2_APP_KEY)');
    }

    return new S3Client({
        endpoint,
        region,
        credentials: {
            accessKeyId,
            secretAccessKey
        }
    });
};

export const uploadImageToStorage = async (base64Data: string, mimeType: string = 'image/png'): Promise<string> => {
    const bucketName = process.env.B2_BUCKET_NAME;
    if (!bucketName) {
        throw new Error('B2_BUCKET_NAME not configured');
    }

    const s3 = getB2Client();
    const buffer = Buffer.from(base64Data, 'base64');
    const fileName = `generated/${randomUUID()}.${mimeType.split('/')[1]}`;

    const upload = new Upload({
        client: s3,
        params: {
            Bucket: bucketName,
            Key: fileName,
            Body: buffer,
            ContentType: mimeType,
            ACL: 'public-read' // Assuming we want public access for the frontend
        }
    });

    await upload.done();

    const publicUrl = `${process.env.B2_ENDPOINT}/${bucketName}/${fileName}`;
    // Determine friendly URL if endpoint includes 's3.'
    // B2 friendly URL: https://f004.backblazeb2.com/file/<bucketName>/<fileName>
    // But typically the endpoint is s3.<region>.backblazeb2.com
    // The reliable public URL depends on bucket settings (public or private).
    // If public: https://<bucketName>.s3.<region>.backblazeb2.com/<fileName> OR with Friendly URL.

    // For now, I'll return a constructed URL that usually works for purely public buckets via the S3 endpoint,
    // or rely on a configureable B2_PUBLIC_URL_PREFIX.

    if (process.env.B2_PUBLIC_URL_PREFIX) {
        return `${process.env.B2_PUBLIC_URL_PREFIX}/${fileName}`;
    }

    // Fallback: Construct standard S3 path style URL if endpoint is provided
    // Note: B2 S3 endpoint often requires path style: endpoint/bucket/key
    return `${process.env.B2_ENDPOINT}/${bucketName}/${fileName}`;
};
