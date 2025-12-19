import { useState, useEffect } from 'react';
import {
    onAuthStateChanged,
    User,
    signInWithPopup,
    GoogleAuthProvider,
    signOut
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { updateUserProfile } from '../services/data/dataService';


export function useAuth() {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setUser(user);
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const signInWithGoogle = async () => {
        const provider = new GoogleAuthProvider();
        try {
            const result = await signInWithPopup(auth, provider);
            const user = result.user;

            // Sync profile to backend after login
            try {
                await updateUserProfile(user.uid, {
                    displayName: user.displayName || 'Sweet Artist',
                    username: user.email?.split('@')[0] || user.uid.slice(0, 8),
                    avatarUrl: user.photoURL || undefined,
                });
            } catch (syncError) {
                console.warn("Profile sync failed, but user is logged in", syncError);
                // We don't throw here to avoid blocking the user if the backend has issues
            }

        } catch (error) {
            console.error("Error signing in with Google", error);
            throw error;
        }
    };


    const logout = async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Error signing out", error);
            throw error;
        }
    };

    return { user, loading, signInWithGoogle, logout };
}
