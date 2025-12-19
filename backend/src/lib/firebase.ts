import admin from 'firebase-admin';

if (!admin.apps.length) {
    // If we have local service account credentials, we could use them here.
    // However, in Cloud Run or with GOOGLE_APPLICATION_CREDENTIALS set,
    // initializeApp() works automatically.
    admin.initializeApp();
}

export const db = admin.firestore();
export const auth = admin.auth();
export const storage = admin.storage();

export default admin;
