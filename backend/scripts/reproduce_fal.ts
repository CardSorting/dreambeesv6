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

    // Test 1: Mapped "9:16" -> "portrait_16_9"
    // Note: This script bypasses falService logic, so we are testing that the Model accepts these values.
    // To properly test the falService logic, we should ideally import falService, but that would require handling Firebase deps etc.
    // For now, we verified the logic change in the code, and we verify here that the Model accepts the enum strings we are using.
    console.log("\n--- Test 1: Enum 'portrait_16_9' (mapped from 9:16) ---");
    try {
        const input1 = {
            prompt: prompt,
            image_size: "portrait_16_9",
            num_inference_steps: 8,
            seed: 12345,
            sync_mode: false,
            num_images: 1,
            enable_safety_checker: true,
            output_format: "png"
        } as any;

        console.log("Input payload (Test 1):", JSON.stringify(input1, null, 2));

        const result1 = await fal.subscribe("fal-ai/z-image/turbo", {
            input: input1,
            logs: false,
        });
        const data1 = result1.data as any;

        if (data1?.images?.[0]?.url) {
            console.log("Test 1 Result URL: Success");
            console.log("Test 1 Dimensions:", data1.images[0].width, "x", data1.images[0].height);
        } else {
            console.log("Test 1 Failed");
        }

    } catch (e: any) {
        console.error("Test 1 Failed:", e.message);
    }

    // Test 2: Direct Enum "square_hd"
    console.log("\n--- Test 2: Direct Enum 'square_hd' ---");
    try {
        const input2 = {
            prompt: prompt,
            image_size: "square_hd",
            num_inference_steps: 8,
            seed: 67890,
            sync_mode: false,
            num_images: 1,
            enable_safety_checker: true,
            output_format: "png"
        } as any;

        console.log("Input payload (Test 2):", JSON.stringify(input2, null, 2));

        const result2 = await fal.subscribe("fal-ai/z-image/turbo", {
            input: input2,
            logs: false,
        });
        const data2 = result2.data as any;

        if (data2?.images?.[0]?.url) {
            console.log("Test 2 Result URL: Success");
            console.log("Test 2 Dimensions:", data2.images[0].width, "x", data2.images[0].height);
        } else {
            console.log("Test 2 Failed");
        }

    } catch (e: any) {
        console.error("Test 2 Failed:", e.message);
    }
}

run();
