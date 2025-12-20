
import admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';
import fetch from 'node-fetch';

// 1. Load Env (from root .env)
// 1. Load Env (from root .env)
const rootEnvPath = path.resolve(process.cwd(), '../.env');
const envVars: Record<string, string> = {};
try {
    const envContent = fs.readFileSync(rootEnvPath, 'utf8');
    envContent.split('\n').forEach(line => {
        const [k, v] = line.split('=');
        if (k && v) envVars[k.trim()] = v.trim();
    });
} catch (e) {
    console.warn('Could not read root .env');
}

const API_KEY = envVars['VITE_FIREBASE_API_KEY'];
const BUCKET = envVars['VITE_FIREBASE_STORAGE_BUCKET'];

if (!API_KEY || !BUCKET) {
    console.error('Missing API_KEY or BUCKET in .env');
    process.exit(1);
}

// 2. Init Admin SDK
// Find service account file in root
const rootDir = path.resolve(process.cwd(), '../');
const serviceAccountPath = path.join(rootDir, 'dreambees-c22de-firebase-adminsdk-fbsvc-45def56a67.json');

if (!fs.existsSync(serviceAccountPath)) {
    console.error('Service account file not found at:', serviceAccountPath);
    process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

async function run() {
    try {
        console.log('Minting custom token...');
        const uid = `test-rest-${Date.now()}`;
        const customToken = await admin.auth().createCustomToken(uid);
        console.log('✅ Custom token minted.');

        // 3. Exchange for ID Token
        console.log('Exchanging for ID token...');
        const authUrl = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${API_KEY}`;
        const authRes = await fetch(authUrl, {
            method: 'POST',
            body: JSON.stringify({ token: customToken, returnSecureToken: true }),
            headers: { 'Content-Type': 'application/json' }
        });

        const authData: any = await authRes.json();
        if (!authRes.ok) {
            throw new Error(`Auth failed: ${JSON.stringify(authData)}`);
        }
        const idToken = authData.idToken;
        console.log('✅ ID Token obtained.');

        // 4. Upload File via REST API
        // Path: images/rest-verification.txt
        const paths = [
            'images/rest-verification.txt',
            'audio/nested/rest-verification.txt',
            'videos/deep/rest-verification.txt'
        ];

        console.log(`Target Bucket: ${BUCKET}`);

        for (const filePath of paths) {
            const encodedPath = encodeURIComponent(filePath);
            const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o?name=${encodedPath}`;

            console.log(`Uploading to ${filePath}...`);
            const uploadRes = await fetch(uploadUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${idToken}`,
                    'Content-Type': 'text/plain'
                },
                body: 'Verification content for flexible rules.'
            });

            if (!uploadRes.ok) {
                const errText = await uploadRes.text();
                throw new Error(`Upload failed for ${filePath}: ${uploadRes.status} ${errText}`);
            }
            const data: any = await uploadRes.json();
            console.log(`✅ Upload success: ${data.name}`);
        }

        console.log('\n🎉 ALL REST UPLOADS PASSED. Flexible rules are verified.');

    } catch (error) {
        console.error('❌ Script Failed:', error);
        process.exit(1);
    }
}

run();
