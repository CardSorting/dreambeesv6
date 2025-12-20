
import { aiService } from '../src/services/aiService.js';
import { logger } from '../src/lib/logger.js';
import 'dotenv/config';

async function verify() {
    console.log("Checking AI Service storyboard generation...");

    // Mock data for a quick check (requires OPENROUTER_API_KEY and DEEPGRAM_API_KEY to be set in .env)
    const mockAudioBase64 = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; // Minimal wav header

    try {
        console.log("Attempting storyboard generation (this may take a moment)...");
        const result = await aiService.generateStoryboard(mockAudioBase64, null, 'audio/wav', 'Cinematic', 'Pop', '16:9');

        console.log("Result keys:", Object.keys(result as object));

        const data = result as any;
        if (data.scenes && Array.isArray(data.scenes)) {
            console.log(`✅ Success: Generated ${data.scenes.length} scenes.`);
            if (data.scenes.length > 0) {
                console.log("First scene prompt:", data.scenes[0].prompt);
            }
        } else {
            console.log("❌ Error: Result missing scenes array.");
        }

        if (data.lrc) {
            console.log("✅ Success: LRC lyrics present.");
            console.log("LRC Snippet:", data.lrc.substring(0, 50) + "...");
        } else {
            console.log("❌ Error: Result missing LRC content.");
        }

    } catch (error: any) {
        console.error("❌ Verification failed:", error.message);
        if (error.message.includes("API Key not found")) {
            console.log("Note: This script requires valid API keys in .env to run fully.");
        }
    }
}

verify().catch(console.error);
