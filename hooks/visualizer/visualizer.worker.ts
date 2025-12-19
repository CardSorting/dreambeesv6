import { VisualizerEngine, VisualizerState } from '../../utils/visualizer/engine';
import { WorkerMessage, WorkerMessageType } from '../../utils/visualizer/workerTypes';

let engine: VisualizerEngine | null = null;
let canvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;

// State
let width = 1920;
let height = 1080;
let dpr = 1;
let currentTime = 0;
let lyrics: any[] = [];
let scenes: any[] = [];
let watermarkText = "";
let audioData: Uint8Array | null = null;

// Cache
const imageBitmaps = new Map<string, ImageBitmap>();

const getImage = (url: string) => {
    return imageBitmaps.get(url) || null;
};

// Animation Loop
let lastTime = 0;
const loop = (timestamp: number) => {
    if (!ctx || !engine) return;

    const deltaTime = lastTime ? (timestamp - lastTime) / 16.67 : 1;
    lastTime = timestamp;

    // Calculate simulated or synced time
    // Note: In the main thread, time is often passed directly or derived. 
    // Here we rely on SYNC updates for generic time, but for smooth animation between syncs, we might need a clock.
    // However, the existing engine relies on 'currentTime' passed in state.
    // UseOffscreenVisualizer sends SYNC with currentTime. 
    // If SYNC is frequent (e.g. every frame or useEffect dependency), we use that.
    // If not, we might need to increment it. 
    // But usually audio time is the source of truth. 
    // Reviewing 'useOffscreenVisualizer.ts', it syncs on [lyrics, scenes, currentTime].
    // If 'currentTime' updates continuously in React (causing re-renders), then we get a stream of SYNCs.
    // If not, we might look stuttery. 
    // 'VisualizerCanvas' gets 'currentTime'. If parent updates it on rAF, we get flood of messages.
    // Assuming 'currentTime' is updated frequently enough or we rely on the prop.
    // Let's stick to the received 'currentTime' to avoid drift sync issues.

    // Audio Processing
    let bassScale = 1.0;
    if (audioData) {
        let energy = 0;
        // Optimization: Use more frequency bins for better bass detection
        const bassBins = Math.min(16, audioData.length);
        for (let i = 0; i < bassBins; i++) {
            energy += audioData[i];
        }
        bassScale = 1.0 + (energy / (bassBins * 255)) * 0.4;
    }

    const state: VisualizerState = {
        width,
        height,
        currentTime,
        lyrics,
        scenes,
        watermarkText,
        bassScale,
        deltaTime,
        audioData,
        dpr
    };

    engine.render(ctx, state, getImage);

    requestAnimationFrame(loop);
};

self.onmessage = (e: MessageEvent<WorkerMessage<WorkerMessageType>>) => {
    const { type, payload } = e.data;

    switch (type) {
        case 'INIT':
            {
                const p = payload as any; // Type assertion helper due to union
                canvas = p.canvas;
                width = p.width;
                height = p.height;
                dpr = p.dpr;
                if (canvas) {
                    ctx = canvas.getContext('2d', { alpha: false }) as OffscreenCanvasRenderingContext2D;
                    engine = new VisualizerEngine();
                    requestAnimationFrame(loop);
                }
            }
            break;

        case 'RESIZE':
            {
                const p = payload as any;
                width = p.width;
                height = p.height;
                dpr = p.dpr;
            }
            break;

        case 'SYNC':
            {
                const p = payload as any;
                lyrics = p.lyrics;
                scenes = p.scenes;
                watermarkText = p.watermarkText;
                currentTime = p.currentTime;
            }
            break;

        case 'AUDIO_DATA':
            audioData = payload as unknown as Uint8Array;
            break;

        case 'ADD_BITMAP':
            {
                const p = payload as any;
                if (p.url && p.bitmap) {
                    imageBitmaps.set(p.url, p.bitmap);
                }
            }
            break;

        case 'REMOVE_BITMAP':
            {
                const p = payload as any;
                if (p.url && imageBitmaps.has(p.url)) {
                    const bitmap = imageBitmaps.get(p.url);
                    if (bitmap) bitmap.close(); // Important: Release memory
                    imageBitmaps.delete(p.url);
                }
            }
            break;
    }
};
