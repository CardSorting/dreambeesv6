import { useRef, useEffect } from 'react';
import { LyricLine, Scene, ProjectConcept } from '../../types';
import { setupHighDPI } from "../../utils/visualizer/canvas";
import { visualizerService } from '../../services/visualizer/VisualizerService';
import { VisualizerState } from '../../utils/visualizer/engine';

interface RendererParams {
    canvasRef: React.RefObject<HTMLCanvasElement>;
    width: number;
    height: number;
    currentTimeRef: React.MutableRefObject<number>;
    lyricsRef: React.MutableRefObject<LyricLine[]>;
    scenesRef: React.MutableRefObject<Scene[]>;
    conceptRef: React.MutableRefObject<ProjectConcept | null | undefined>;
    analyserRef: React.MutableRefObject<AnalyserNode | null>;
    audioRef?: React.RefObject<HTMLAudioElement>;
    watermarkText: string;
    getImage: (url: string) => HTMLImageElement | null;
    isEnabled?: boolean;
}

export const useVisualizerRenderer = ({
    canvasRef,
    width,
    height,
    currentTimeRef,
    lyricsRef,
    scenesRef,
    conceptRef,
    analyserRef,
    audioRef,
    watermarkText,
    getImage,
    isEnabled = true
}: RendererParams) => {
    const lastRenderTimeRef = useRef<number>(0);
    const engine = visualizerService.getEngine();

    useEffect(() => {
        if (!isEnabled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;

        let ctx: CanvasRenderingContext2D | null = null;
        try {
            ctx = canvas.getContext('2d', { alpha: false });
        } catch (err) {
            console.error("Failed to acquire 2D context (likely transferred to Offscreen):", err);
        }
        if (!ctx) return;

        let animationFrameId: number;

        const render = (now: number) => {
            const deltaTime = lastRenderTimeRef.current ? (now - lastRenderTimeRef.current) / 16.67 : 1;
            lastRenderTimeRef.current = now;

            setupHighDPI(canvas, ctx, width, height);

            const t = audioRef && audioRef.current ? audioRef.current.currentTime : currentTimeRef.current;

            let frequencyData: Uint8Array | null = null;
            let bassScale = 1.0;
            if (analyserRef.current) {
                frequencyData = new Uint8Array(analyserRef.current.frequencyBinCount);
                analyserRef.current.getByteFrequencyData(frequencyData as any);
                let energy = 0; for (let i = 0; i < 8; i++) energy += frequencyData[i];
                bassScale = 1.0 + (energy / 2040) * 0.2;
            }

            const visualizerState: VisualizerState = {
                width,
                height,
                currentTime: t,
                lyrics: lyricsRef.current,
                scenes: scenesRef.current,
                concept: conceptRef.current,
                watermarkText,
                bassScale,
                deltaTime,
                audioData: frequencyData,
                dpr: window.devicePixelRatio || 1
            };

            engine.render(ctx, visualizerState, getImage);

            animationFrameId = requestAnimationFrame(render);
        };

        animationFrameId = requestAnimationFrame(render);
        return () => cancelAnimationFrame(animationFrameId);
    }, [isEnabled, width, height, watermarkText, getImage]);
};
