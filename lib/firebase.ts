import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
    projectId: "dreambees-c22de",
    appId: "1:460423239280:web:2cb174dea67a67c757c6b5",
    storageBucket: "dreambees-c22de.firebasestorage.app",
    apiKey: "AIzaSyCZQlIQ0fM4jNpiTiLEu9ewLRpCImdrRpc",
    authDomain: "dreambees-c22de.firebaseapp.com",
    messagingSenderId: "460423239280",
    measurementId: "G-EDR2WQ9CBG"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
