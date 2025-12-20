
import admin from 'firebase-admin';
import * as path from 'path';
import * as fs from 'fs';

// Initialize Firebase Admin
// Assuming running from 'backend' directory
const serviceAccountPath = path.resolve(process.cwd(), '../dreambees-c22de-firebase-adminsdk-fbsvc-45def56a67.json');

if (!fs.existsSync(serviceAccountPath)) {
    console.error(`Service account file not found at: ${serviceAccountPath}`);
    process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

const seedData = async () => {
    try {
        console.log('Starting seed process...');

        // 1. Seed Users
        const users = [
            {
                id: 'user_123',
                username: 'demo_user',
                displayName: 'Demo User',
                email: 'demo@example.com',
                photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=demo',
                createdAt: admin.firestore.Timestamp.now(),
                plan: 'pro',
                credits: 100
            },
            {
                id: 'user_456',
                username: 'test_creator',
                displayName: 'Test Creator',
                email: 'creator@example.com',
                photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=creator',
                createdAt: admin.firestore.Timestamp.now(),
                plan: 'free',
                credits: 10
            }
        ];

        for (const user of users) {
            await db.collection('users').doc(user.id).set(user);
            console.log(`Seeded user: ${user.id}`);
        }

        // 2. Seed Projects
        const projects = [
            {
                id: 'project_abc',
                userId: 'user_123',
                name: 'Summer Vibes Karaoke',
                status: 'completed',
                metadata: {
                    style: 'cinematic',
                    aspectRatio: '16:9',
                    duration: 180,
                    genre: 'Pop'
                },
                assets: {
                    audioUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4', // Dummy URL
                    lrcContent: '[00:00.00] Summer vibes...\n[00:05.00] In the air...',
                    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4' // Dummy URL
                },
                scenes: [
                    {
                        id: 'scene_1',
                        time: 0,
                        description: 'Intro',
                        prompt: 'A sunny beach with palm trees',
                        imageUrl: 'https://picsum.photos/seed/scene1/1920/1080',
                        status: 'completed'
                    }
                ],
                createdAt: admin.firestore.Timestamp.now(),
                updatedAt: admin.firestore.Timestamp.now()
            },
            {
                id: 'project_def',
                userId: 'user_123',
                name: 'Draft Project',
                status: 'draft',
                metadata: {
                    style: 'anime',
                    aspectRatio: '9:16',
                    duration: 60
                },
                assets: {},
                scenes: [],
                createdAt: admin.firestore.Timestamp.now(),
                updatedAt: admin.firestore.Timestamp.now()
            }
        ];

        for (const project of projects) {
            await db.collection('projects').doc(project.id).set(project);
            console.log(`Seeded project: ${project.id}`);
        }

        console.log('Seeding completed successfully.');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
};

seedData();
