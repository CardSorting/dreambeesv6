import { z } from 'zod';

const cleanString = z.preprocess(
    (val) => (val === null || val === "" ? undefined : val),
    z.string().min(1).optional()
);

const requiredCleanString = z.preprocess(
    (val) => (val === null || val === "" ? undefined : val),
    z.string().min(1, "Prompt is required")
);

const cleanUrl = z.preprocess(
    (val) => (val === null || val === "" ? undefined : val),
    z.string().url().optional()
);

const cleanNumber = z.preprocess(
    (val) => (val === null || val === "" || val === undefined ? undefined : Number(val)),
    z.number().positive().optional()
);

export const generateImageSchema = z.object({
    prompt: requiredCleanString,
    aspectRatio: cleanString,
    imageUrls: z.array(z.string().url()).optional()
});

export const generateLrcSchema = z.object({
    audioBase64: cleanString,
    audioUrl: cleanUrl,
    mimeType: cleanString,
    genre: cleanString,
    textData: cleanString,
    songDuration: cleanNumber,
}).refine(data => data.audioBase64 || data.textData || data.audioUrl, {
    message: "Either audioBase64, audioUrl, or textData is required",
    path: ["audioBase64", "audioUrl", "textData"],
});

export const generateStoryboardSchema = z.object({
    audioBase64: cleanString,
    audioUrl: cleanUrl,
    mimeType: cleanString,
    style: cleanString,
    genre: cleanString,
    aspectRatio: cleanString,
}).refine(data => data.audioBase64 || data.audioUrl, {
    message: "Either audioBase64 or audioUrl is required",
    path: ["audioBase64", "audioUrl"],
});
