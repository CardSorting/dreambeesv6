import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import { randomUUID } from 'crypto';

export const getB2Client = () => {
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
    const bucketName = process.env.B2_BUCKET;
    if (!bucketName) {
        throw new Error('B2_BUCKET not configured');
    }

    const s3 = getB2Client();
    const buffer = Buffer.from(base64Data, 'base64');
    let extension = mimeType.split('/')[1] || 'bin';
    if (extension.includes(';')) {
        extension = extension.split(';')[0];
    }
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

    const publicUrlBase = process.env.B2_PUBLIC_URL || process.env.B2_PUBLIC_URL_PREFIX;
    if (publicUrlBase) {
        return `${publicUrlBase}/${fileName}`;
    }

    return `${process.env.B2_ENDPOINT}/${bucketName}/${fileName}`;
};

export const uploadFileToStorageStream = async (file: Express.Multer.File, folder: string = 'generated'): Promise<string> => {
    const bucketName = process.env.B2_BUCKET;
    if (!bucketName) {
        throw new Error('B2_BUCKET not configured');
    }

    const s3 = getB2Client();
    let extension = file.mimetype.split('/')[1] || 'bin';
    if (extension.includes(';')) {
        extension = extension.split(';')[0];
    }
    const fileName = `${folder}/${randomUUID()}.${extension}`;

    const upload = new Upload({
        client: s3,
        params: {
            Bucket: bucketName,
            Key: fileName,
            Body: file.buffer, // Using memory storage buffer
            ContentType: file.mimetype,
            // ACL: 'public-read' // Removed to avoid AccessDenied if bucket ACLs are restrictive
        }
    });

    await upload.done();

    const publicUrlBase = process.env.B2_PUBLIC_URL || process.env.B2_PUBLIC_URL_PREFIX;
    if (publicUrlBase) {
        return `${publicUrlBase}/${fileName}`;
    }

    return `${process.env.B2_ENDPOINT}/${bucketName}/${fileName}`;
};

export const getPresignedUploadUrl = async (mimeType: string, folder: string = 'generated'): Promise<{ url: string; key: string }> => {
    const bucketName = process.env.B2_BUCKET;
    if (!bucketName) {
        throw new Error('B2_BUCKET not configured');
    }

    const s3 = getB2Client();
    let extension = mimeType.split('/')[1] || 'bin';
    if (extension.includes(';')) {
        extension = extension.split(';')[0];
    }
    const fileName = `${folder}/${randomUUID()}.${extension}`;

    const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: fileName,
        ContentType: mimeType,
    });

    // Signed URL expires in 1 hour (3600 seconds)
    const url = await getSignedUrl(s3, command, { expiresIn: 3600 });

    return { url, key: fileName };
};
