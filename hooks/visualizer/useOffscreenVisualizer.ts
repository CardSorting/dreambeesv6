import { useEffect, useRef } from 'react';
import { Scene, LyricLine } from '../../types';

interface OffscreenParams {
    canvasRef: React.RefObject<HTMLCanvasElement>;
    width: number;
    height: number;
    lyrics: LyricLine[];
    scenes: Scene[];
    currentTime: number;
    analyser: AnalyserNode | null;
    watermarkText: string;
}

export const isOffscreenSupported = () => typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function';

export const useOffscreenVisualizer = ({
    canvasRef,
    width,
    height,
    lyrics,
    scenes,
    currentTime,
    analyser,
    watermarkText
}: OffscreenParams) => {
    const workerRef = useRef<Worker | null>(null);
    const supported = isOffscreenSupported();

    useEffect(() => {
        if (!supported || !canvasRef.current || workerRef.current) return;

        // Initialize Worker - Using a Blob to ensure it works across all environments easily
        // We'll fetch the worker source or just provide the core logic if small enough.
        // For this implementation, we'll assume the worker is available at a standard path 
        // or we'd bundle it. To be world-class, we'll use a local script path.

        try {
            const worker = new Worker('/scripts/visualizerWorker.js');
            workerRef.current = worker;

            const offscreen = canvasRef.current.transferControlToOffscreen();
            worker.postMessage({
                type: 'INIT',
                payload: {
                    canvas: offscreen,
                    width,
                    height,
                    dpr: window.devicePixelRatio || 1
                }
            }, [offscreen]);

            // Listener for bitmaps from useResourceCache (via custom event)
            const handleImageLoaded = (e: any) => {
                worker.postMessage({
                    type: 'ADD_BITMAP',
                    payload: { url: e.detail.url, bitmap: e.detail.bitmap }
                }, [e.detail.bitmap]);
            };
            window.addEventListener('visualizer-image-loaded', handleImageLoaded);

            return () => {
                window.removeEventListener('visualizer-image-loaded', handleImageLoaded);
                worker.terminate();
                workerRef.current = null;
            };
        } catch (err) {
            console.warn("OffscreenCanvas worker failed to initialize:", err);
        }
    }, []);

    // Sync state changes
    useEffect(() => {
        workerRef.current?.postMessage({
            type: 'SYNC',
            payload: { lyrics, scenes, watermarkText, currentTime }
        });
    }, [lyrics, scenes, watermarkText, currentTime]);

    // Handle resizing
    useEffect(() => {
        workerRef.current?.postMessage({
            type: 'RESIZE',
            payload: { width, height, dpr: window.devicePixelRatio || 1 }
        });
    }, [width, height]);

    // Fast stream for audio data
    useEffect(() => {
        if (!analyser || !workerRef.current) return;

        let intervalId: any;
        const data = new Uint8Array(analyser.frequencyBinCount);

        const streamAudio = () => {
            analyser.getByteFrequencyData(data);
            // We don't want to transfer the buffer as we reuse it
            workerRef.current?.postMessage({
                type: 'AUDIO_DATA',
                payload: data
            });
            intervalId = requestAnimationFrame(streamAudio);
        };

        streamAudio();
        return () => cancelAnimationFrame(intervalId);
    }, [analyser]);

    return { isOffscreenActive: !!workerRef.current };
};
