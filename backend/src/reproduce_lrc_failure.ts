
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Fix __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 1. Load Env (from backend root .env)
const envPath = path.resolve(__dirname, '../.env');
const rootEnvPath = path.resolve(__dirname, '../../.env');

// Try loading env files
[rootEnvPath, envPath].forEach(p => {
    try {
        if (fs.existsSync(p)) {
            console.log(`Loading env from ${p}`);
            const envContent = fs.readFileSync(p, 'utf8');
            envContent.split('\n').forEach(line => {
                const [k, v] = line.split('=');
                if (k && v && !process.env[k.trim()]) {
                    process.env[k.trim()] = v.trim();
                }
            });
        }
    } catch (e) {
        console.warn(`Could not read env file at ${p}`);
    }
});

// Import aiService dynamically to ensure env vars are loaded first
async function run() {
    try {
        console.log('Importing aiService...');
        const { aiService } = await import('../src/services/aiService.js');

        // Use a known public audio file if the firestore token is expired
        // For testing, let's try to assume the previous URL works or ask the user.
        // But better yet, let's try a stable public song URL for testing purposes if possible.
        // Use NASA sample which definitely has speech
        const audioUrl = 'https://static.deepgram.com/examples/nasa-spacewalk-interview.wav';
        const mimeType = 'audio/wav';

        console.log(`Starting LRC generation for: ${audioUrl}`);

        const startTime = Date.now();
        // Pass duration if known, but optional
        const lrc = await aiService.generateLrc(null, audioUrl, mimeType);
        const duration = Date.now() - startTime;

        console.log(`✅ LRC Generation Successful (${duration}ms)`);
        console.log('--- LRC OUTPUT ---');
        console.log(lrc);
        console.log('------------------');

    } catch (error: any) {
        console.error('❌ LRC Generation Failed');
        console.error('Error Name:', error.name);
        console.error('Error Message:', error.message);
        console.log('Ensure DEEPGRAM_API_KEY is set in .env');
    }
}

run();
