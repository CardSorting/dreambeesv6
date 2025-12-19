import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { LyricLine, Scene } from '../types';

interface VisualizerCanvasProps {
  lyrics: LyricLine[];
  scenes: Scene[];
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

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
}

const VisualizerCanvas = forwardRef<VisualizerHandle, VisualizerCanvasProps>(({
  lyrics,
  scenes,
  currentTime,
  width,
  height,
  isPlaying,
  analyser,
  audioRef,
  watermarkText = "DreamBees",
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const particlesRef = useRef<Particle[]>([]);

  // Refs for animation loop
  const currentTimeRef = useRef(currentTime);
  const lyricsRef = useRef(lyrics);
  const scenesRef = useRef(scenes);
  const analyserRef = useRef(analyser);


  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current,
  }));

  // Sync refs
  useEffect(() => { currentTimeRef.current = currentTime; }, [currentTime]);
  useEffect(() => { lyricsRef.current = lyrics; }, [lyrics]);
  useEffect(() => { scenesRef.current = scenes; }, [scenes]);
  useEffect(() => { analyserRef.current = analyser; }, [analyser]);

  // Preload Images logic
  useEffect(() => {
    scenes.forEach(scene => {
      if (scene.imageUrl && !imageCacheRef.current.has(scene.imageUrl)) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = scene.imageUrl;
        imageCacheRef.current.set(scene.imageUrl, img);
      }
    });
  }, [scenes]);

  // Initialize particles
  useEffect(() => {
    if (particlesRef.current.length === 0) {
      for (let i = 0; i < 150; i++) {
        particlesRef.current.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.5,
          vy: -(Math.random() * 0.5 + 0.2),
          size: Math.random() * 2 + 0.5,
          alpha: Math.random() * 0.5 + 0.1,
          life: Math.random() * 100
        });
      }
    }
  }, [width, height]);

  // Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;

      // Use direct audio ref time if available for frame-perfect sync, otherwise fallback to React state time
      const t = audioRef && audioRef.current ? audioRef.current.currentTime : currentTimeRef.current;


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
        // Focus on sub-bass/bass frequencies (bins 0-10 approx for fft 256)
        for (let i = 0; i < 8; i++) bassEnergy += frequencyData[i];
        bassEnergy /= 8;
        bassScale = 1.0 + (bassEnergy / 255) * 0.15;
      }

      // --- 2. Background Rendering (Crossfade + Ken Burns) ---
      ctx.fillStyle = '#0f172a'; // Slate-900 base
      ctx.fillRect(0, 0, w, h);

      // Identify Scenes
      const currentSceneIndex = scenesRef.current.reduce((acc, scene, idx) => {
        return t >= scene.time ? idx : acc;
      }, 0);

      const currentScene = scenesRef.current[currentSceneIndex];
      const prevScene = scenesRef.current[currentSceneIndex - 1];

      // Helper for ease-in-out
      const smoothstep = (min: number, max: number, value: number) => {
        const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
        return x * x * (3 - 2 * x);
      };

      const drawSceneLayer = (scene: Scene, opacity: number, index: number) => {
        if (!scene.imageUrl) return false;
        const img = imageCacheRef.current.get(scene.imageUrl);
        if (!img || !img.complete) return false;

        // Ken Burns logic
        const timeOffset = t - scene.time;
        const duration = 20;
        const progress = (timeOffset % duration) / duration;
        const zoomFactor = 0.15;

        let scale = 1.0;
        let tx = 0;

        // Alternate directions based on scene index
        if (index % 2 === 0) {
          scale = 1.0 + (progress * zoomFactor);
          tx = -(progress * (w * 0.05));
        } else {
          scale = (1.0 + zoomFactor) - (progress * zoomFactor);
          tx = -((1 - progress) * (w * 0.05));
        }

        scale *= bassScale;

        const ratio = Math.max(w / img.width, h / img.height);
        const scaledW = img.width * ratio * scale;
        const scaledH = img.height * ratio * scale;
        const x = (w - scaledW) / 2 + tx;
        const y = (h - scaledH) / 2;

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.drawImage(img, 0, 0, img.width, img.height, x, y, scaledW, scaledH);
        ctx.restore();
        return true;
      };

      // Rendering Logic with Fallback and Crossfade
      let activeSceneDrawn = false;
      const currentReady = currentScene && currentScene.imageUrl && imageCacheRef.current.has(currentScene.imageUrl);

      if (currentReady) {
        const timeInScene = t - currentScene.time;
        const fadeDuration = 2.0;

        // Check if we should crossfade from previous
        if (prevScene && timeInScene < fadeDuration) {
          const prevReady = prevScene.imageUrl && imageCacheRef.current.has(prevScene.imageUrl);
          if (prevReady) {
            // Draw Prev (Bottom)
            drawSceneLayer(prevScene, 1.0, currentSceneIndex - 1);
            // Draw Current (Top) with Fade
            const alpha = smoothstep(0, fadeDuration, timeInScene);
            drawSceneLayer(currentScene, alpha, currentSceneIndex);
            activeSceneDrawn = true;
          }
        }

        if (!activeSceneDrawn) {
          // Standard draw
          drawSceneLayer(currentScene, 1.0, currentSceneIndex);
          activeSceneDrawn = true;
        }
      } else {
        // Current not ready, find last valid scene
        let fallbackIdx = currentSceneIndex - 1;
        while (fallbackIdx >= 0) {
          const s = scenesRef.current[fallbackIdx];
          if (s.imageUrl && imageCacheRef.current.has(s.imageUrl)) {
            drawSceneLayer(s, 1.0, fallbackIdx);
            activeSceneDrawn = true;
            break;
          }
          fallbackIdx--;
        }
      }

      // If still nothing drawn (start of song or errors), draw placeholder or generating text
      if (!activeSceneDrawn) {
        ctx.save();
        ctx.fillStyle = '#1e293b'; // Slate-800
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '60px Inter, sans-serif';
        ctx.fillText("GENERATING VISUALS...", w / 2, h / 2);

        // Simple pulse effect
        const pulse = (Math.sin(Date.now() / 300) + 1) / 2;
        ctx.globalAlpha = 0.2 * pulse;
        ctx.fillStyle = '#6366f1';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // --- 3. Particles ---
      ctx.globalCompositeOperation = 'screen';
      particlesRef.current.forEach(p => {
        p.y += p.vy * bassScale;
        p.x += p.vx;
        p.life -= 0.1;

        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (bassScale * 0.8 + 0.2), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 220, 150, ${p.alpha})`;
        ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';

      // --- 4. Vignette ---
      const gradient = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.85);
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.6)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // --- 5. Spectrum ---
      if (frequencyData) {
        const barCount = 120;
        const step = Math.floor(bufferLength / barCount);
        const barWidth = w / barCount;

        for (let i = 0; i < barCount; i++) {
          let value = 0;
          for (let j = 0; j < step; j++) value += frequencyData[i * step + j];
          value /= step;

          const barHeight = Math.pow((value / 255), 1.5) * (h * 0.25);

          if (barHeight > 1) {
            const x = i * barWidth;
            const y = h - barHeight;

            ctx.fillStyle = `rgba(255, 255, 255, 0.3)`;
            ctx.fillRect(x, y, barWidth - 1, barHeight);
            ctx.fillStyle = `rgba(255, 255, 255, 0.05)`;
            ctx.fillRect(x, h, barWidth - 1, barHeight * 0.5);
          }
        }
      }

      // --- 6. Lyrics ---
      const activeLyricIdx = lyricsRef.current.findIndex((l, i, arr) => {
        const next = arr[i + 1];
        return t >= l.time && (!next || t < next.time);
      });

      const centerY = h / 2;
      // Dynamic sizing based on canvas width
      const baseFontSize = Math.min(w * 0.08, 56);
      const lineHeight = baseFontSize * 1.25;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Helper for wrapping text
      const getLines = (text: string, maxWidth: number) => {
        const words = text.split(" ");
        const lines = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
          const word = words[i];
          const width = ctx.measureText(currentLine + " " + word).width;
          if (width < maxWidth) {
            currentLine += " " + word;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        }
        lines.push(currentLine);
        return lines;
      };

      for (let i = activeLyricIdx - 2; i <= activeLyricIdx + 2; i++) {
        if (i < 0 || i >= lyricsRef.current.length) continue;
        const line = lyricsRef.current[i];
        const offset = i - activeLyricIdx;

        // Calculate Y position - stack multiple lines if needed
        let y = centerY + (offset * lineHeight * 2.5); // increased spacing for potential multi-lines

        if (i === activeLyricIdx) {
          const scale = 1.0 + (bassScale - 1) * 0.15;
          ctx.save();
          ctx.translate(w / 2, y);
          ctx.scale(scale, scale);

          ctx.shadowColor = 'rgba(255, 200, 50, 0.8)';
          ctx.shadowBlur = 30 * bassScale;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;

          const textGrad = ctx.createLinearGradient(0, -baseFontSize / 2, 0, baseFontSize / 2);
          textGrad.addColorStop(0, '#ffffff');
          textGrad.addColorStop(1, '#ffeb3b');

          ctx.fillStyle = textGrad;
          ctx.font = `900 ${baseFontSize}px Inter, system-ui, sans-serif`;

          const maxWidth = w * 0.9; // 90% of screen width
          const lines = getLines(line.text, maxWidth);

          lines.forEach((l, idx) => {
            const lineOffset = (idx - (lines.length - 1) / 2) * lineHeight;
            ctx.fillText(l, 0, lineOffset);

            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.strokeText(l, 0, lineOffset);
          });

          ctx.shadowBlur = 0;
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(w / 2, y);
          const dist = Math.abs(offset);
          const opacity = Math.max(0, 0.5 - dist * 0.15);
          const blur = dist * 2;

          ctx.filter = `blur(${blur}px)`;
          ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
          ctx.font = `700 ${baseFontSize * 0.7}px Inter, system-ui, sans-serif`; // Smaller for inactive

          const maxWidth = w * 0.8;
          const lines = getLines(line.text, maxWidth);

          lines.forEach((l, idx) => {
            const lineOffset = (idx - (lines.length - 1) / 2) * (lineHeight * 0.7);
            ctx.fillText(l, 0, lineOffset);
          });

          ctx.restore();
        }
      }

      // --- 7. Watermark (TikTok Style) ---
      const wmText = watermarkText;
      const wmInterval = 5; // seconds per position
      const wmCycle = t % (wmInterval * 2);
      const wmPosition = wmCycle < wmInterval ? 'left' : 'right'; // Alternates

      // Smooth fade transition between positions 
      // Fade out at end of interval, Fade in at start
      const fadeTime = 0.5; // seconds
      let wmOpacity = 1.0;

      // Calculate opacity based on cycle
      if (wmCycle < fadeTime) wmOpacity = wmCycle / fadeTime;
      else if (wmCycle > wmInterval - fadeTime && wmCycle < wmInterval) wmOpacity = (wmInterval - wmCycle) / fadeTime;
      else if (wmCycle > wmInterval && wmCycle < wmInterval + fadeTime) wmOpacity = (wmCycle - wmInterval) / fadeTime;
      else if (wmCycle > (wmInterval * 2) - fadeTime) wmOpacity = ((wmInterval * 2) - wmCycle) / fadeTime;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, wmOpacity * 0.8)); // Max 0.8 opacity

      // Pulsing effect
      const wmScale = 1.0 + Math.sin(t * 3) * 0.05;

      // Setup Font
      ctx.font = '900 24px Inter, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      const wmMetrics = ctx.measureText(wmText);
      const wmH = 24;
      const wmW = wmMetrics.width;
      const wmPadding = 20;

      let wmX, wmY;

      if (wmPosition === 'left') {
        // Top Left
        wmX = wmPadding + (wmW / 2);
        wmY = wmPadding + (wmH / 2) + 40; // Offset for status bar if any
        ctx.textAlign = 'left';
      } else {
        // Bottom Right
        wmX = w - wmPadding - (wmW / 2);
        wmY = h - wmPadding - (wmH / 2);
        ctx.textAlign = 'right';
      }

      ctx.translate(wmPosition === 'left' ? wmPadding : w - wmPadding, wmY);
      ctx.scale(wmScale, wmScale);

      // Draw Badge Background
      // ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      // ctx.beginPath();
      // ctx.roundRect(wmPosition === 'left' ? 0 : -wmW - 20, -wmH/2 - 10, wmW + 20, wmH + 20, 8);
      // ctx.fill();

      // Draw Text with Shadow
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;

      // TikTok Blue/Red Offset effect
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillText(wmText, wmPosition === 'left' ? 0 : 0, 0);

      // Slight chromatic aberration
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = 'rgba(255, 0, 80, 0.5)';
      ctx.fillText(wmText, (wmPosition === 'left' ? 0 : 0) - 1, -1);
      ctx.fillStyle = 'rgba(0, 242, 234, 0.5)';
      ctx.fillText(wmText, (wmPosition === 'left' ? 0 : 0) + 1, 1);
      ctx.restore();

      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [width, height]);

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
