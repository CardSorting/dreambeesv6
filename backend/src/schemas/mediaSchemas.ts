import { z } from 'zod';

export const uploadMediaSchema = z.object({
    videoBase64: z.string().optional(),
    audioBase64: z.string().optional(),
    mimeType: z.string().default('application/octet-stream')
}).refine(data => data.videoBase64 || data.audioBase64, {
    message: "Either videoBase64 or audioBase64 must be provided",
    path: ["videoBase64"]
});

export type UploadMediaRequest = z.infer<typeof uploadMediaSchema>;

export const getUploadUrlSchema = z.object({
    mimeType: z.string().min(1),
    folder: z.string().optional()
});

export type GetUploadUrlRequest = z.infer<typeof getUploadUrlSchema>;
