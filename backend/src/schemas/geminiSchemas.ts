import { z } from 'zod';

export const generateImageSchema = z.object({
    prompt: z.string().min(1, "Prompt is required"),
});

export const generateLrcSchema = z.object({
    audioBase64: z.string().optional(),
    audioUrl: z.string().optional(),
    mimeType: z.string().optional(),
    textData: z.string().optional(),
    songDuration: z.number().optional(),
}).refine(data => data.audioBase64 || data.textData || data.audioUrl, {
    message: "Either audioBase64, audioUrl, or textData is required",
    path: ["audioBase64", "audioUrl", "textData"],
});

export const generateStoryboardSchema = z.object({
    audioBase64: z.string().optional(),
    audioUrl: z.string().optional(),
    mimeType: z.string().optional(),
    style: z.string().optional(),
}).refine(data => data.audioBase64 || data.audioUrl, {
    message: "Either audioBase64 or audioUrl is required",
    path: ["audioBase64", "audioUrl"],
});
