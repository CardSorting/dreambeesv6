import { useRef, useEffect } from 'react';
import { LyricLine, Scene } from '../../types';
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
    analyserRef: React.MutableRefObject<AnalyserNode | null>;
    audioRef?: React.RefObject<HTMLAudioElement>;
    watermarkText: string;
    getImage: (url: string) => HTMLImageElement | null;
    getLayout: (id: string, text: string, maxWidth: number, ctx: CanvasRenderingContext2D) => string[];
}

export const useVisualizerRenderer = ({
    canvasRef,
    width,
    height,
    currentTimeRef,
    lyricsRef,
    scenesRef,
    analyserRef,
    audioRef,
    watermarkText,
    getImage,
    getLayout
}: RendererParams) => {
    const lastRenderTimeRef = useRef<number>(0);
    const engine = visualizerService.getEngine();

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: false });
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
    }, [width, height, watermarkText, getImage, getLayout]);
};
