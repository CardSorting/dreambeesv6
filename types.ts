export type ProcessStatus = 'idle' | 'loading' | 'success' | 'error';
export type AspectRatio = '16:9' | '9:16';
export type AppStep = 'upload' | 'processing' | 'studio' | 'export';
export type AppView = 'feed' | 'discovery' | 'profile' | 'create' | 'pricing';

export interface LyricWord {
  text: string;
  time: number; // Absolute time in seconds when this word starts
}

export interface LyricLine {
  id?: string;
  time: number; // Time in seconds
  text: string;
  words?: LyricWord[];
}

export interface ProjectConcept {
  emotionalCore: string;
  visualMetaphor: string;
  palette: string[];
  setting: string;
}

export interface Scene {
  id: string;
  time: number;
  description: string;
  prompt: string;
  imageUrl: string | null;
  status: 'pending' | 'generating' | 'completed' | 'error';
  concept?: ProjectConcept; // Optional per-scene concept if needed, or global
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

export interface UserProfile { // Keeping for backward compat if needed, but we should align with User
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
    genre?: string;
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



// --- Types from Frontend ---

export interface User {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  createdAt: number;
  subscriptionTier?: 'free' | 'pro' | 'premium';
  subscriptionStatus?: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete' | 'incomplete_expired' | 'unpaid';
}

export interface KaraokeVideo {
  id: string;
  userId: string;
  user: User;
  audioUrl: string;
  thumbnailUrl: string | null;
  title: string;
  lyrics: LyricLine[];
  scenes: Scene[];
  duration: number;
  viewCount: number;
  createdAt: number;
  genre: string;
}

export type SubscriptionTier = 'free' | 'basic' | 'pro' | 'premium';
export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete' | 'incomplete_expired' | 'unpaid';

export interface Subscription {
  id: string;
  userId: string;
  status: SubscriptionStatus;
  tier: SubscriptionTier;
  currentPeriodStart: number;
  currentPeriodEnd: number;
  cancelAtPeriodEnd: boolean;

  stripeSubscriptionId?: string;
  stripeCustomerId?: string;
}

export interface PricingFeature {
  text: string;
  included: boolean;
  highlight?: boolean;
  tooltip?: string;
}

export interface PricingTier {
  id: string;
  name: string;
  tier: SubscriptionTier;
  price: number;
  priceId: string;
  currency: string;
  interval: 'month' | 'year';
  features: PricingFeature[];
  popular?: boolean;
  savings?: string;
}

