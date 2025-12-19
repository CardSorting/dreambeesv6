import { Request } from 'express';
import { StorageEngine } from 'multer';
import { Upload } from '@aws-sdk/lib-storage';
import { getB2Client } from './storage.js';
import { randomUUID } from 'crypto';

interface B2StorageOptions {
    folder?: string;
}

export class B2StorageEngine implements StorageEngine {
    private folder: string;

    constructor(opts: B2StorageOptions) {
        this.folder = opts.folder || 'uploads';
    }

    _handleFile(req: Request, file: Express.Multer.File, cb: (error?: any, info?: Partial<Express.Multer.File>) => void): void {
        const bucketName = process.env.B2_BUCKET;
        if (!bucketName) {
            return cb(new Error('B2_BUCKET not configured'));
        }

        const s3 = getB2Client();

        // Determine folder from request body if available (note: body might not be parsed yet if fields come after file)
        // For reliability, we trust the constructor folder or specific header overrides if needed.
        // But common pattern is to use a fixed folder or logic here. 
        // Let's check if req.body.folder is available (busboy parses fields sequentially).
        // If 'folder' field is sent BEFORE 'file', it works. If not, we default.
        const targetFolder = req.body.folder || this.folder;

        let extension = file.mimetype.split('/')[1] || 'bin';
        if (extension.includes(';')) {
            extension = extension.split(';')[0];
        }

        const key = `${targetFolder}/${randomUUID()}.${extension}`;

        const upload = new Upload({
            client: s3,
            params: {
                Bucket: bucketName,
                Key: key,
                Body: file.stream,
                ContentType: file.mimetype,
            },
        });

        upload.done()
            .then(() => {
                const publicUrlBase = process.env.B2_PUBLIC_URL || process.env.B2_PUBLIC_URL_PREFIX;
                let publicUrl;
                if (publicUrlBase) {
                    publicUrl = `${publicUrlBase}/${key}`;
                } else {
                    publicUrl = `${process.env.B2_ENDPOINT}/${bucketName}/${key}`;
                }

                // Attach properties to the file object for the controller to use
                cb(null, {
                    path: publicUrl, // We map 'path' to the public URL for easy access
                    filename: key,
                    destination: bucketName
                });
            })
            .catch((err) => {
                cb(err);
            });
    }

    _removeFile(req: Request, file: Express.Multer.File, cb: (error: Error | null) => void): void {
        // Implement cleanup if needed, but for immutable storage logs allow overwrite or manual cleanup.
        // We generally don't delete on simple failures unless strictly transactional.
        cb(null);
    }
}
