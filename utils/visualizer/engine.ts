import { Scene, LyricLine, ProjectConcept } from '../../types';
import { ParticleSystem } from './renderers/ParticleSystem';
import { SceneRenderer } from './renderers/SceneRenderer';
import { SpectrumRenderer } from './renderers/SpectrumRenderer';
import { LyricsRenderer } from './renderers/LyricsRenderer';
import { WatermarkRenderer } from './renderers/WatermarkRenderer';

export interface VisualizerState {
    width: number;
    height: number;
    currentTime: number;
    lyrics: LyricLine[];
    scenes: Scene[];
    concept?: ProjectConcept | null;
    watermarkText: string;
    bassScale: number;
    deltaTime: number;
    audioData: Uint8Array | null;
    dpr: number;
}

export class VisualizerEngine {
    private particleSystem: ParticleSystem;
    private sceneRenderer: SceneRenderer;
    private spectrumRenderer: SpectrumRenderer;
    private lyricsRenderer: LyricsRenderer;
    private watermarkRenderer: WatermarkRenderer;

    private lastWidth = 0;
    private lastHeight = 0;

    constructor() {
        this.particleSystem = new ParticleSystem();
        this.sceneRenderer = new SceneRenderer();
        this.spectrumRenderer = new SpectrumRenderer();
        this.lyricsRenderer = new LyricsRenderer();
        this.watermarkRenderer = new WatermarkRenderer();
    }

    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        state: VisualizerState,
        getImage: (url: string) => HTMLImageElement | ImageBitmap | null | undefined
    ) {
        const { width: dw, height: dh, bassScale, deltaTime, dpr, currentTime, scenes, lyrics, concept, watermarkText, audioData } = state;

        // Clear cache on resize
        if (this.lastWidth !== dw || this.lastHeight !== dh) {
            this.lyricsRenderer.clearCache();
            this.lastWidth = dw;
            this.lastHeight = dh;
        }

        // Apply High-DPI scale
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 1. Clear - Deep dark background
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, dw, dh);

        // 2. Background Scenes
        this.sceneRenderer.render(ctx, dw, dh, currentTime, bassScale, scenes, getImage);

        // 3. Particles
        this.particleSystem.render(ctx, dw, dh, bassScale, deltaTime);

        // 4. Spectrum
        this.spectrumRenderer.render(ctx, dw, dh, audioData);

        // 5. Lyrics
        this.lyricsRenderer.render(ctx, dw, dh, currentTime, lyrics, bassScale, concept);

        // 6. Watermark
        this.watermarkRenderer.render(ctx, dw, dh, currentTime, watermarkText);
    }
}
