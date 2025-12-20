
import 'dotenv/config';
import { aiService } from '../src/services/aiService.js';

async function verifyEnhancedStoryboard() {
    console.log("--- Testing Enhanced Storyboard Generation ---");

    // Mock audio data (wav header)
    const mockAudioBase64 = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
    const style = "Cinematic";
    const genre = "Electronic";

    try {
        console.log("Generating enhanced storyboard...");
        // Note: This might take a while as it calls OpenRouter
        const result = await aiService.generateStoryboard(mockAudioBase64, null, 'audio/wav', style, genre) as any;

        console.log("\nGenerated Concept:");
        console.log(JSON.stringify(result.concept, null, 2));

        if (result.concept.lightingStrategy) {
            console.log("✅ Success: lightingStrategy found in concept.");
        } else {
            console.log("❌ Error: lightingStrategy missing from concept.");
        }

        if (result.scenes && result.scenes.length > 0) {
            const firstScene = result.scenes[0];
            console.log("\nFirst Scene Sample:");
            console.log(JSON.stringify(firstScene, null, 2));

            if (firstScene.transition && firstScene.lighting) {
                console.log("\n✅ Success: transition and lighting found in scenes.");
            } else {
                console.log("\n❌ Error: transition or lighting missing from scenes.");
            }

            console.log(`\nGenerated ${result.scenes.length} scenes.`);
        } else {
            console.log("\n❌ Error: No scenes generated.");
        }

    } catch (error: any) {
        console.error("\n❌ Enhancement test failed:", error.message);
    }
}

verifyEnhancedStoryboard().catch(console.error);
