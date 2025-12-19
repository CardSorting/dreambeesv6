export interface LyricLine {
  time: number; // Time in seconds
  text: string;
}

export interface Scene {
  id: string;
  time: number;
  description: string; // The musical section (e.g., "Chorus 1")
  prompt: string;      // The visual prompt
  imageUrl: string | null;
  status: 'pending' | 'generating' | 'completed' | 'error';
}

export interface VideoSettings {
  width: number;
  height: number;
  fps: number;
}

export enum RecorderState {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  credits: number;
  plan: 'free' | 'pro';
  createdAt: any; // Firestore Timestamp
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  status: 'draft' | 'processing' | 'completed' | 'failed';
  metadata: {
    style: string;
    aspectRatio: '16:9' | '9:16';
    duration: number;
  };
  assets: {
    audioUrl?: string;
    lrcContent?: string;
    videoUrl?: string;
  };
  scenes: Scene[];
  createdAt: any; // Firestore Timestamp
  updatedAt: any; // Firestore Timestamp
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  projectIds: string[]; // IDs of projects included in this collection
  thumbnailUrl?: string | null;
  isPublic: boolean;
  createdAt: any; // Firestore Timestamp
  updatedAt: any; // Firestore Timestamp
}
