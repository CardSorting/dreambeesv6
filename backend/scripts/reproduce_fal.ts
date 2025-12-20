import { fal } from "@fal-ai/client";
import dotenv from 'dotenv';
import path from 'path';

// Load .env from backend root
dotenv.config({ path: path.join(process.cwd(), '.env') });

async function run() {
    if (!process.env.FAL_KEY) {
        console.error("FAL_KEY not set in .env");
        process.exit(1);
    }
    fal.config({ credentials: process.env.FAL_KEY });

    const prompt = "A hyper-realistic landscape, 8k, detailed texture";
    const imageSize = "landscape_16_9";

    console.log("Submitting Fal AI request (Z-Image Turbo)...");
    console.log("Prompt:", prompt);
    console.log("Image Size:", imageSize);

    try {
        const result = await fal.subscribe("fal-ai/z-image/turbo", {
            input: {
                prompt: prompt,
                image_size: imageSize,
                num_inference_steps: 4,
                seed: Math.floor(Math.random() * 1000000),
                enable_safety_checker: true,
                sync_mode: false
            },
            logs: true
        });

        const data = result.data as any;

        if (data && data.images && data.images.length > 0) {
            console.log("Success! Image returned.");
            const img = data.images[0];
            console.log("URL:", img.url.substring(0, 50) + "...");
            console.log("Dimensions:", img.width, "x", img.height);
        } else {
            console.error("Failure: No images returned.");
            console.log("Full Result:", JSON.stringify(result, null, 2));
        }

    } catch (error: any) {
        console.error("Error invoking Fal AI:", error);
        if (error.body) {
            console.error("Error Body:", JSON.stringify(error.body, null, 2));
        }
    }
}

run();
