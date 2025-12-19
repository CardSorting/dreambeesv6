import { z } from 'zod';

export const generateImageSchema = z.object({
    prompt: z.string().min(1, "Prompt is required"),
});

export const generateLrcSchema = z.object({
    audioBase64: z.string().optional(),
    mimeType: z.string().optional(),
    textData: z.string().optional(),
    songDuration: z.number().optional(),
}).refine(data => data.audioBase64 || data.textData, {
    message: "Either audioBase64 or textData is required",
    path: ["audioBase64", "textData"],
});

export const generateStoryboardSchema = z.object({
    audioBase64: z.string().min(1, "Audio is required"),
    mimeType: z.string().optional(),
    style: z.string().optional(),
});
