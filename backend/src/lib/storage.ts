import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import { randomUUID, createHash } from 'crypto';

export const STORAGE_PATHS = {
    GENERATED: 'generated',
    CACHE: 'generated/cache',
    UPLOADS: 'uploads',
    AUDIO: 'audio',
    VIDEOS: 'videos'
};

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

/**
 * Universal helper to resolve the public URL of a stored file
 */
export const resolvePublicUrl = (fileName: string): string => {
    const bucketName = process.env.B2_BUCKET;
    const publicUrlBase = process.env.B2_PUBLIC_URL || process.env.B2_PUBLIC_URL_PREFIX;

    if (!fileName) return '';

    // If fileName is already a full URL, return it
    if (fileName.startsWith('http')) return fileName;

    if (publicUrlBase) {
        return `${publicUrlBase}/${fileName}`;
    }

    return `${process.env.B2_ENDPOINT}/${bucketName}/${fileName}`;
};

/**
 * Generate a deterministic key based on content (for caching)
 */
export const generateDeterministicKey = (prefix: string, content: string, extension: string): string => {
    const hash = createHash('sha256').update(content).digest('hex');
    return `${prefix}/${hash}.${extension}`;
};

/**
 * Check if a file exists in the bucket
 */
export const checkFileExists = async (key: string): Promise<boolean> => {
    const bucketName = process.env.B2_BUCKET;
    if (!bucketName) return false;

    const s3 = getB2Client();
    try {
        await s3.send(new HeadObjectCommand({
            Bucket: bucketName,
            Key: key,
        }));
        return true;
    } catch (error: any) {
        if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
            return false;
        }
        throw error;
    }
};

export const uploadFileToStorage = async (base64Data: string, mimeType: string, folder: string = 'generated', customFileName?: string): Promise<string> => {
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
    const fileName = customFileName || `${folder}/${randomUUID()}.${extension}`;

    const upload = new Upload({
        client: s3,
        params: {
            Bucket: bucketName,
            Key: fileName,
            Body: buffer,
            ContentType: mimeType,
            CacheControl: 'public, max-age=31536000, immutable',
            // ACL removed: We rely on Bucket-level public settings to avoid "AccessDenied" for PutObjectAcl
        },
        queueSize: 4, // Concurrent parts for larger files
        partSize: 5 * 1024 * 1024, // 5MB parts
    });

    await upload.done();
    return resolvePublicUrl(fileName);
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
            Body: file.buffer,
            ContentType: file.mimetype,
            CacheControl: 'public, max-age=31536000, immutable',
        },
        queueSize: 4,
        partSize: 5 * 1024 * 1024,
    });

    await upload.done();
    return resolvePublicUrl(fileName);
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

export const getFileStream = async (key: string) => {
    const bucketName = process.env.B2_BUCKET;
    if (!bucketName) {
        throw new Error('B2_BUCKET not configured');
    }

    const s3 = getB2Client();
    const response = await s3.send(new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
    }));

    return {
        stream: response.Body,
        contentType: response.ContentType,
        contentLength: response.ContentLength,
        cacheControl: response.CacheControl,
    };
};
