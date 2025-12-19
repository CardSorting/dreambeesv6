import { PricingTier } from '../types';
import { Zap, Sparkles, Crown, Check, Infinity, Star, Rocket, Shield, Palette, Video, Music, Layers } from 'lucide-react';

export const PRICING_TIERS: PricingTier[] = [
    {
        id: 'free',
        name: 'Starter',
        tier: 'free',
        price: 0,
        priceId: '',
        currency: 'USD',
        interval: 'month',
        features: [
            { text: '3 songs per day', included: true },
            { text: '500-second duration limit', included: true },
            { text: 'Standard audio quality', included: true },
            { text: 'Watermarked videos', included: true },
            { text: 'Public profile', included: true },
            { text: 'Full song duration', included: false },
            { text: 'High-fidelity audio', included: false },
            { text: 'Commercial rights', included: false },
        ],
    },
    {
        id: 'basic',
        name: 'Artist',
        tier: 'basic',
        price: 9.99,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_BASIC || 'price_1SKm8nIA2zQnWbn5l1qHqnb1',
        currency: 'USD',
        interval: 'month',
        popular: true,
        features: [
            { text: '50 Credits / mo', included: true, highlight: true },
            { text: 'Standard Generation Speed', included: true },
            { text: 'Public Gallery', included: true },
            { text: 'No watermarks', included: true },
            { text: 'HD Video export (1080p)', included: true },
        ],
    },
    {
        id: 'premium',
        name: 'Superstar',
        tier: 'premium',
        price: 29.99,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_PREMIUM || 'price_1SKm8oIA2zQnWbn5iZEnHcuK',
        currency: 'USD',
        interval: 'month',
        savings: 'Save with annual',
        features: [
            { text: '200 Credits / mo', included: true, highlight: true },
            { text: 'Fast Generation', included: true },
            { text: 'Private Gallery', included: true },
            { text: 'Commercial Usage', included: true, highlight: true },
            { text: 'Priority Support', included: true },
        ],
    },
    {
        id: 'pro',
        name: 'Legend',
        tier: 'pro',
        price: 99.99,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_PRO || 'price_1SKm8oIA2zQnWbn59GzT1fvk',
        currency: 'USD',
        interval: 'month',
        features: [
            { text: '1000 Credits / mo', included: true, highlight: true },
            { text: 'Turbo Generation', included: true },
            { text: 'Dedicated Account Manager', included: true },
            { text: 'Early Access features', included: true },
        ]
    },
];

export const PRICING_FEATURES_ICONS = {
    unlimited: Infinity,
    premium: Sparkles,
    hd: Video,
    watermark: Shield,
    priority: Zap,
    early: Rocket,
    support: Star,
    custom: Palette,
    api: Layers,
    commercial: Crown,
    manager: Star,
};

export const getTierByPriceId = (priceId: string): PricingTier | undefined => {
    return PRICING_TIERS.find(tier => tier.priceId === priceId);
};

export const getTierById = (tierId: string): PricingTier | undefined => {
    return PRICING_TIERS.find(tier => tier.id === tierId);
};

