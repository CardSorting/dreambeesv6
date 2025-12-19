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

export const uploadFileToStorage = async (base64Data: string, mimeType: string, folder: string = 'generated'): Promise<string> => {
    const bucketName = process.env.B2_BUCKET_NAME;
    if (!bucketName) {
        throw new Error('B2_BUCKET_NAME not configured');
    }

    const s3 = getB2Client();
    const buffer = Buffer.from(base64Data, 'base64');
    const extension = mimeType.split('/')[1] || 'bin';
    const fileName = `${folder}/${randomUUID()}.${extension}`;

    const upload = new Upload({
        client: s3,
        params: {
            Bucket: bucketName,
            Key: fileName,
            Body: buffer,
            ContentType: mimeType,
            ACL: 'public-read'
        }
    });

    await upload.done();

    if (process.env.B2_PUBLIC_URL_PREFIX) {
        return `${process.env.B2_PUBLIC_URL_PREFIX}/${fileName}`;
    }

    return `${process.env.B2_ENDPOINT}/${bucketName}/${fileName}`;
};
