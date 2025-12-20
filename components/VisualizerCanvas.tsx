import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { LyricLine, Scene, ProjectConcept } from '../types';
import { useResourceCache } from '../hooks/visualizer/useResourceCache';
import { useVisualizerRenderer } from '../hooks/visualizer/useVisualizerRenderer';
import { useOffscreenVisualizer, isOffscreenSupported } from '../hooks/visualizer/useOffscreenVisualizer';

interface VisualizerCanvasProps {
  lyrics: LyricLine[];
  scenes: Scene[];
  concept?: ProjectConcept | null;
  currentTime: number;
  width: number;
  height: number;
  isPlaying: boolean;
  analyser: AnalyserNode | null;
  audioRef?: React.RefObject<HTMLAudioElement>;
  watermarkText?: string;
}

export interface VisualizerHandle {
  getCanvas: () => HTMLCanvasElement | null;
}

const VisualizerCanvas = forwardRef<VisualizerHandle, VisualizerCanvasProps>(({
  lyrics,
  scenes,
  concept,
  currentTime,
  width,
  height,
  isPlaying,
  analyser,
  audioRef,
  watermarkText = "DreamBees",
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentTimeRef = useRef(currentTime);
  const lyricsRef = useRef(lyrics);
  const scenesRef = useRef(scenes);
  const conceptRef = useRef(concept);
  const analyserRef = useRef(analyser);

  // State to track if we should try offscreen (starts true if supported, becomes false if it fails)
  const [shouldTryOffscreen, setShouldTryOffscreen] = React.useState(isOffscreenSupported());

  // 1. Attempt OffscreenCanvas Rendering (World-Class Optimization)
  const { isOffscreenActive, addBitmap, removeBitmap } = useOffscreenVisualizer({
    canvasRef,
    width,
    height,
    lyrics,
    scenes,
    concept,
    currentTime,
    analyser,
    watermarkText,
    onFail: () => {
      console.warn("VisualizerCanvas: Worker initialization failed, falling back to main thread.");
      setShouldTryOffscreen(false);
    }
  });

  // Resource Cache with direct worker communication
  const { getImage } = useResourceCache(scenes, currentTime, width, addBitmap, removeBitmap);

  // 2. Fallback Main-Thread Renderer
  // Active if we decided NOT to use offscreen (unsupported or failed) OR strict checks fail
  useVisualizerRenderer({
    canvasRef: isOffscreenActive ? { current: null } : canvasRef,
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
    isEnabled: !shouldTryOffscreen
  });

  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current,
  }));

  // Sync refs to avoid re-triggering the renderer hook unnecessarily
  useEffect(() => { currentTimeRef.current = currentTime; }, [currentTime]);
  useEffect(() => { lyricsRef.current = lyrics; }, [lyrics]);
  useEffect(() => { scenesRef.current = scenes; }, [scenes]);
  useEffect(() => { analyserRef.current = analyser; }, [analyser]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="w-full h-full object-cover"
    />
  );
});

VisualizerCanvas.displayName = 'VisualizerCanvas';

export default VisualizerCanvas;
