import { GoogleGenAI, Type } from "@google/genai";
import { Request, Response } from 'express';

const getClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API Key not found in environment variables");
    }
    return new GoogleGenAI({ apiKey });
};

import { uploadImageToStorage } from '../lib/storage.js';

export const generateImage = async (req: Request, res: Response) => {
    try {
        const { prompt } = req.body;
        if (!prompt) return res.status(400).json({ error: "Prompt is required" });

        const ai = getClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash', // Updated to faster model for better results usually, or keep original if specific
            contents: {
                parts: [{
                    text: `Generate a high-quality 4k wallpaper. Style: ${prompt}. No text.`,
                }],
            },
            config: {
                imageConfig: {
                    imageSize: '1K',
                    aspectRatio: '16:9'
                }
            }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData && part.inlineData.data) {
                try {
                    // Start of B2 Integration
                    if (process.env.B2_BUCKET_NAME) {
                        const imageUrl = await uploadImageToStorage(part.inlineData.data, 'image/png');
                        return res.json({ imageUrl });
                    }
                } catch (storageError) {
                    console.error("Failed to upload to storage, falling back to base64:", storageError);
                }

                // Fallback to base64
                return res.json({ imageUrl: `data:image/png;base64,${part.inlineData.data}` });
            }
        }
        res.status(500).json({ error: "No image generated" });
    } catch (error: any) {
        console.error("Image generation error:", error);
        res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
};

export const generateLrc = async (req: Request, res: Response) => {
    try {
        const { audioBase64, mimeType, textData, songDuration } = req.body;

        const ai = getClient();
        let contents: any = {};

        if (textData) {
            const prompt = `Convert these lyrics to LRC format for a ${Math.floor(songDuration)}s song. Distribute lines evenly. Return ONLY LRC content. Lyrics: ${textData}`;
            contents = { parts: [{ text: prompt }] };
        } else if (audioBase64) {
            contents = {
                parts: [
                    {
                        text: "Listen to this audio. Transcribe the lyrics and format them as a standard LRC file. Timestamps must be extremely accurate to the vocals [mm:ss.xx]. Return ONLY the LRC content, no code blocks."
                    },
                    {
                        inlineData: {
                            mimeType: mimeType || 'audio/mp3',
                            data: audioBase64
                        }
                    }
                ]
            };
        } else {
            return res.status(400).json({ error: "Either audio or text is required" });
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: contents,
        });

        let text = response.text || "";
        text = text.replace(/```lrc/g, '').replace(/```/g, '').trim();
        res.json({ lrc: text });

    } catch (error: any) {
        console.error("LRC generation error:", error);
        res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
};

export const generateStoryboard = async (req: Request, res: Response) => {
    try {
        const { audioBase64, mimeType, style } = req.body;
        if (!audioBase64) return res.status(400).json({ error: "Audio is required" });

        const ai = getClient();

        let stylePrompt = style;
        if (style === "Kawaii MEOWACC") {
            stylePrompt = "MEOWACC style: playful, kawaii-tech visual language blending pastel Y2K internet aesthetics with cozy cat-themed charm. Early-2000s web culture reborn, soft gradients, bubbly shapes, expressive neko energy. Pastel color palettes (pinks, blues, lavenders, creams), rounded shapes, soft glow effects, sparkles. Cat motifs (ears, paws, whiskers) as visual accents.";
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    {
                        text: `Listen to this song. Break it down into 8 to 12 distinct musical sections (e.g., Intro, Verse 1, Chorus, Bridge, Outro) based on mood/tempo changes. 
                        For each section, provide:
                        1. 'time': Start time in seconds (number).
                        2. 'description': Name of section (string).
                        3. 'prompt': A highly descriptive, artistic visual prompt for an image generator that captures the mood of this specific section.
                        
                        GUIDELINES:
                        - VISUAL STYLE: ${stylePrompt}. 8k resolution, high fidelity.
                        - CAMERA WORK: Vary camera angles significantly between sections. Use keywords like "Wide establishing shot", "Extreme close-up", "Dutch angle", "Overhead drone shot", "Low angle looking up".
                        - PROGRESSION: The visual intensity should match the song's energy.
                        - THEME: Maintain a cohesive narrative theme but change the perspective and environment dynamics.
                        
                        Return raw JSON.`
                    },
                    {
                        inlineData: {
                            mimeType: mimeType || 'audio/mp3',
                            data: audioBase64
                        }
                    }
                ]
            },
            config: {
                responseMimeType: "application/json",
                // Note: Schema definition omitted mainly to keep it simple, relying on prompt execution & responseMimeType
            }
        });

        try {
            const scenes = JSON.parse(response.text || "[]");
            res.json({ scenes });
        } catch (e) {
            console.error("Failed to parse storyboard JSON", e);
            res.json({ scenes: [] });
        }
    } catch (error: any) {
        console.error("Storyboard generation error:", error);
        res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
};

