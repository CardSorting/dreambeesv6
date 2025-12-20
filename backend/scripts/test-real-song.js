
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { DeepgramService } from '../dist/services/deepgramService.js';
import { logger } from '../dist/lib/logger.js';

// Load env vars
dotenv.config();

// Mock logger
logger.info = console.log;
logger.warn = console.warn;
logger.error = console.error;

const runRealTest = async () => {
    console.log("🚀 Running REAL Deepgram Test...");
    console.log("Audio: I’M FEELING LUCKY TONIGHT.mp3");

    try {
        const service = new DeepgramService();

        const filePath = path.join(process.cwd(), 'scripts', "I’M FEELING LUCKY TONIGHT.mp3");
        if (!fs.existsSync(filePath)) {
            throw new Error(`File not found: ${filePath}`);
        }

        const fileBuffer = fs.readFileSync(filePath);
        const base64Audio = fileBuffer.toString('base64');
        const mimeType = 'audio/mpeg';
        const LATENCY_OFFSET = -0.2;

        console.log("Sending to Deepgram (this may take a moment)...");
        const startTime = Date.now();

        const lrc = await service.generateLrc({
            base64: base64Audio,
            mimeType: mimeType,
            latencyOffset: LATENCY_OFFSET
        });

        const duration = (Date.now() - startTime) / 1000;
        console.log(`\n✅ Generated in ${duration.toFixed(2)}s`);

        const outputPath = path.join(process.cwd(), 'scripts', 'output.lrc');
        fs.writeFileSync(outputPath, lrc);
        console.log(`\n💾 Full output saved to: ${outputPath}`);

        console.log("\n--- HEAD (First 15 lines) ---");
        const lines = lrc.split('\n');
        console.log(lines.slice(0, 15).join('\n'));
        console.log("...");

        if (lrc.length > 0) {
            console.log("✨ SUCCESS: LRC content generated.");
        } else {
            console.log("❌ FAILURE: Empty content.");
        }

    } catch (e) {
        console.error("❌ TEST FAILED:", e);
    }
};

runRealTest();
