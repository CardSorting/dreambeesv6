import { useRef, useEffect } from 'react';
import { LyricLine, Scene } from '../../types';
import { setupHighDPI, drawVignette } from '../../utils/visualizer/canvas';
import { smoothstep } from '../../utils/visualizer/rendering';
import {
    drawPlaceholderLayer,
    drawSceneLayer,
    drawSpectrumLayer,
    drawLyricsLayer,
    drawWatermarkLayer
} from '../../utils/visualizer/layers';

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
    renderParticles: (ctx: CanvasRenderingContext2D, dw: number, dh: number, bassScale: number, deltaTime: number) => void;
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
    renderParticles,
    getImage,
    getLayout
}: RendererParams) => {
    const lastRenderTimeRef = useRef<number>(0);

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
            const dw = width;
            const dh = height;

            // --- 1. Audio Analysis ---
            let bassScale = 1.0;
            let frequencyData: Uint8Array | null = null;
            let bufferLength = 0;

            if (analyserRef.current) {
                const activeAnalyser = analyserRef.current;
                bufferLength = activeAnalyser.frequencyBinCount;
                frequencyData = new Uint8Array(bufferLength);
                activeAnalyser.getByteFrequencyData(frequencyData as any);

                let bassEnergy = 0;
                for (let i = 0; i < 8; i++) bassEnergy += frequencyData[i];
                bassEnergy /= 8;
                bassScale = 1.0 + (bassEnergy / 255) * 0.2;
            }

            // --- 2. Background Rendering ---
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, dw, dh);

            const currentSceneIndex = scenesRef.current.reduce((acc, scene, idx) => t >= scene.time ? idx : acc, 0);
            const currentScene = scenesRef.current[currentSceneIndex];
            const prevScene = scenesRef.current[currentSceneIndex - 1];

            let activeSceneDrawn = false;
            if (currentScene && currentScene.imageUrl) {
                const timeInScene = t - currentScene.time;
                const fadeDuration = 2.0;

                // Crossfade logic
                if (prevScene && timeInScene < fadeDuration) {
                    const prevImg = getImage(prevScene.imageUrl!);
                    const currImg = getImage(currentScene.imageUrl);
                    if (prevImg && currImg) {
                        drawSceneLayer(ctx, prevScene, prevImg, 1.0, currentSceneIndex - 1, t, dw, dh, bassScale);
                        drawSceneLayer(ctx, currentScene, currImg, smoothstep(0, fadeDuration, timeInScene), currentSceneIndex, t, dw, dh, bassScale);
                        activeSceneDrawn = true;
                    }
                }

                if (!activeSceneDrawn) {
                    const img = getImage(currentScene.imageUrl);
                    if (img) {
                        drawSceneLayer(ctx, currentScene, img, 1.0, currentSceneIndex, t, dw, dh, bassScale);
                        activeSceneDrawn = true;
                    }
                }
            }

            // Fallback to previous scenes if current is loading
            if (!activeSceneDrawn) {
                let fallbackIdx = currentSceneIndex - 1;
                while (fallbackIdx >= 0) {
                    const s = scenesRef.current[fallbackIdx];
                    const img = s.imageUrl ? getImage(s.imageUrl) : null;
                    if (img) {
                        drawSceneLayer(ctx, s, img, 1.0, fallbackIdx, t, dw, dh, bassScale);
                        activeSceneDrawn = true;
                        break;
                    }
                    fallbackIdx--;
                }
            }

            // Show placeholder if nothing is ready
            if (!activeSceneDrawn) {
                drawPlaceholderLayer(ctx, dw, dh);
            }

            // --- 3. Particles ---
            renderParticles(ctx, dw, dh, bassScale, deltaTime);

            // --- 4. Vignette ---
            drawVignette(ctx, dw, dh);

            // --- 5. Spectrum ---
            drawSpectrumLayer(ctx, frequencyData, bufferLength, dw, dh);

            // --- 6. Lyrics ---
            const activeLyricIdx = lyricsRef.current.findIndex((l, i, arr) => {
                const next = arr[i + 1];
                return t >= l.time && (!next || t < next.time);
            });
            drawLyricsLayer(ctx, lyricsRef.current, activeLyricIdx, t, dw, dh, bassScale, getLayout);

            // --- 7. Watermark ---
            drawWatermarkLayer(ctx, watermarkText, t, dw, dh);

            animationFrameId = requestAnimationFrame(render);
        };

        animationFrameId = requestAnimationFrame(render);
        return () => cancelAnimationFrame(animationFrameId);
    }, [width, height, watermarkText, renderParticles, getImage, getLayout]);
};
