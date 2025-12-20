import { useEffect, useRef, useCallback } from 'react';
import { Scene, LyricLine, ProjectConcept } from '../../types';
// Import worker using Vite's standardized syntax
import VisualizerWorker from './visualizer.worker?worker';

interface OffscreenParams {
    canvasRef: React.RefObject<HTMLCanvasElement>;
    width: number;
    height: number;
    lyrics: LyricLine[];
    scenes: Scene[];
    concept?: ProjectConcept | null;
    currentTime: number;
    analyser: AnalyserNode | null;
    watermarkText: string;
    onFail?: () => void;
}

export const isOffscreenSupported = () => typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function';

export const useOffscreenVisualizer = ({
    canvasRef,
    width,
    height,
    lyrics,
    scenes,
    concept,
    currentTime,
    analyser,
    watermarkText,
    onFail
}: OffscreenParams) => {
    const workerRef = useRef<Worker | null>(null);
    const supported = isOffscreenSupported();

    // Callbacks for direct communication to be used by resource cache
    const addBitmap = useCallback((url: string, bitmap: ImageBitmap) => {
        workerRef.current?.postMessage({
            type: 'ADD_BITMAP',
            payload: { url, bitmap }
        }, [bitmap]); // Transfer ownership
    }, []);

    const removeBitmap = useCallback((url: string) => {
        workerRef.current?.postMessage({
            type: 'REMOVE_BITMAP',
            payload: { url }
        });
    }, []);

    // Initialize Worker
    useEffect(() => {
        if (!supported) return;

        // Prevent double init or init if canvas is missing
        if (!canvasRef.current || workerRef.current) return;

        try {
            const worker = new VisualizerWorker();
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

            return () => {
                worker.terminate();
                workerRef.current = null;
            };
        } catch (err) {
            console.warn("OffscreenCanvas worker failed to initialize:", err);
            workerRef.current = null;
            if (onFail) onFail();
        }
    }, [supported]); // Run once on mount if supported

    // Sync State Changes
    useEffect(() => {
        workerRef.current?.postMessage({
            type: 'SYNC',
            payload: { lyrics, scenes, concept, watermarkText, currentTime }
        });
    }, [lyrics, scenes, concept, watermarkText, currentTime]);

    // Handle Resizing
    useEffect(() => {
        workerRef.current?.postMessage({
            type: 'RESIZE',
            payload: { width, height, dpr: window.devicePixelRatio || 1 }
        });
    }, [width, height]);

    // Fast Stream for Audio Data
    useEffect(() => {
        if (!analyser || !workerRef.current) return;

        let intervalId: number;
        const data = new Uint8Array(analyser.frequencyBinCount);

        const streamAudio = () => {
            analyser.getByteFrequencyData(data);
            // Post data to worker (cloned, not transferred, as we reuse buffer)
            workerRef.current?.postMessage({
                type: 'AUDIO_DATA',
                payload: data
            }); // sending TypedArray copies it efficiently

            intervalId = requestAnimationFrame(streamAudio);
        };

        streamAudio();
        return () => cancelAnimationFrame(intervalId);
    }, [analyser]);

    return {
        isOffscreenActive: !!workerRef.current,
        addBitmap,
        removeBitmap
    };
};
