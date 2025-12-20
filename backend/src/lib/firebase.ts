import admin from 'firebase-admin';

if (!admin.apps.length) {
    // Check if we have an explicit project ID from environment
    const projectId = process.env.FIREBASE_PROJECT_ID;

    // In Cloud Run, initializeApp() usually auto-detects credentials.
    // If projectId is different from the hosting project (eggplays vs dreambees-c22de),
    // we must explicitly provide it.
    if (projectId) {
        console.log(`Initializing Firebase Admin with specific project ID: ${projectId}`);
        admin.initializeApp({
            credential: admin.credential.applicationDefault(),
            projectId: projectId,
            storageBucket: process.env.STORAGE_BUCKET
        });
    } else {
        console.log('Initializing Firebase Admin with default configuration');
        admin.initializeApp({
            storageBucket: process.env.STORAGE_BUCKET
        });
    }
}

export const db = admin.firestore();
export const auth = admin.auth();
export const storage = admin.storage();

export default admin;
