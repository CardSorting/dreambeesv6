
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
        // We need to import from the compiled JS if running with node, or TS if running with ts-node
        // Given we are in scripts/ and likely running with ts-node, we assume src/services/aiService.ts
        const { aiService } = await import('../src/services/aiService.js');

        const audioUrl = 'https://firebasestorage.googleapis.com/v0/b/dreambees-c22de.firebasestorage.app/o/audio%2FmDc5YMu6a2W2BsYGLXkU3O5tUsE2%2F685d30f4-8dda-4011-b030-eb78235ef5fc.mpeg?alt=media&token=40b42c66-bb35-40a5-b391-fe19230c4495';
        const mimeType = 'audio/mpeg';

        console.log(`Starting LRC generation for: ${audioUrl}`);

        const startTime = Date.now();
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
        if (error.response) {
            console.error('Response Status:', error.response.status);
            console.error('Response Data:', await error.response.text().catch(() => 'No body'));
        }
        if (error.cause) {
            console.error('Cause:', error.cause);
        }
        console.error('Full Error:', error);
    }
}

run();
