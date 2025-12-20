import { Scene, LyricLine, ProjectConcept } from '../../types';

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

interface WrappedLine {
    text: string;
    width: number;
}

interface CachedTextLayout {
    width: number; // width used for wrapping
    lines: WrappedLine[];
    font: string;
}

export class VisualizerEngine {
    private particles: Float32Array;
    private particleCount = 200;
    private particleStride = 7;

    // Performance: Sprite for particles
    private particleSprite: HTMLCanvasElement | null = null;

    // Cache for wrapped text to avoid re-measuring every frame
    private textCache: Map<string, CachedTextLayout> = new Map();
    private lastWidth = 0;
    private lastHeight = 0;

    constructor() {
        this.particles = new Float32Array(this.particleCount * this.particleStride);
        this.initParticles(1920, 1080);
        this.createParticleSprite();
    }

    private createParticleSprite() {
        // Create a pre-rendered smooth dot
        if (typeof document === 'undefined') return; // Server-side safety

        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const center = size / 2;
        const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.4, 'rgba(255, 230, 200, 0.8)');
        gradient.addColorStop(1, 'rgba(255, 230, 200, 0)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);

        this.particleSprite = canvas;
    }

    private initParticles(w: number, h: number) {
        for (let i = 0; i < this.particleCount; i++) {
            this.resetParticle(i, w, h, true);
        }
    }

    private resetParticle(index: number, w: number, h: number, randomY = false) {
        const o = index * this.particleStride;
        this.particles[o + 0] = Math.random() * w; // x
        this.particles[o + 1] = randomY ? Math.random() * h : h + 20; // y
        this.particles[o + 2] = (Math.random() - 0.5) * 0.5; // vx
        this.particles[o + 3] = -(Math.random() * 0.5 + 0.5); // vy 
        this.particles[o + 4] = Math.random() * 2.5 + 0.5; // size base
        this.particles[o + 5] = Math.random() * 0.5 + 0.2; // alpha base
        this.particles[o + 6] = Math.random() * 100; // phase
    }

    public render(
        ctx: CanvasRenderingContext2D,
        state: VisualizerState,
        getImage: (url: string) => HTMLImageElement | ImageBitmap | null | undefined
    ) {
        const { width: dw, height: dh, bassScale, deltaTime, dpr } = state;

        // Clear cache on resize
        if (this.lastWidth !== dw || this.lastHeight !== dh) {
            this.textCache.clear();
            this.lastWidth = dw;
            this.lastHeight = dh;
        }

        // Apply High-DPI scale
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 1. Clear
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, dw, dh);

        // 2. Background
        this.drawBackground(ctx, state, getImage);

        // 3. Particles (Optimized)
        this.drawParticles(ctx, dw, dh, bassScale, deltaTime);

        // 4. Spectrum
        this.drawSpectrum(ctx, state);

        // 5. Lyrics
        this.drawLyrics(ctx, state);

        // 6. Watermark
        this.drawWatermark(ctx, state);
    }

    private drawBackground(ctx: CanvasRenderingContext2D, state: VisualizerState, getImage: (url: string) => HTMLImageElement | ImageBitmap | null | undefined) {
        const { width: dw, height: dh, currentTime: t, bassScale, scenes } = state;
        const sceneIndex = scenes.reduce((acc, sc, idx) => t >= sc.time ? idx : acc, 0);
        const cur = scenes[sceneIndex];
        const prev = scenes[sceneIndex - 1];

        // Shared optimization: Pre-calculate common fade logic
        const fade = 2.5;

        // Helper defined outside loop to avoid allocation (though JS engine optimizes this well, being explicit helps)
        const drawLayer = (sc: Scene, opacity: number, idx: number) => {
            if (!sc.imageUrl) return false;
            const img = getImage(sc.imageUrl);
            if (!img) return false;

            // Optimization: Skip if fully transparent
            if (opacity < 0.01) return true;

            const duration = 20;
            const zoomAmount = 0.2;
            const progress = ((t - sc.time) % duration) / duration;

            let scale, tx, ty;

            if (idx % 2 === 0) {
                scale = 1.05 + (progress * zoomAmount);
                tx = -(progress * (dw * 0.08));
                ty = -(progress * (dh * 0.05));
            } else {
                scale = (1.05 + zoomAmount) - (progress * zoomAmount);
                tx = -((1 - progress) * (dw * 0.08));
                ty = -((1 - progress) * (dh * 0.05));
            }

            scale += (bassScale - 1.0) * 0.02;

            const r = Math.max(dw / img.width, dh / img.height);
            const sw = img.width * r * scale;
            const sh = img.height * r * scale;
            const cx = (dw - sw) / 2 + tx;
            const cy = (dh - sh) / 2 + ty;

            ctx.save();
            ctx.globalAlpha = opacity;
            ctx.drawImage(img, 0, 0, img.width, img.height, cx, cy, sw, sh);

            // Baked-in darken overlay for inactive?
            // Just drawing a global darken is faster than per-layer if we can, but layer-specific is fine.
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(0, 0, dw, dh);

            ctx.restore();
            return true;
        };

        let drawn = false;
        if (cur && cur.imageUrl) {
            const inSc = t - cur.time;
            if (prev && inSc < fade) {
                if (drawLayer(prev, 1.0, sceneIndex - 1)) {
                    const x = Math.max(0, Math.min(1, inSc / fade));
                    const alpha = x * x * (3 - 2 * x); // Smoothstep
                    drawLayer(cur, alpha, sceneIndex);
                    drawn = true;
                }
            }
            if (!drawn) drawn = drawLayer(cur, 1.0, sceneIndex);
        }

        if (!drawn) {
            for (let i = sceneIndex - 1; i >= 0; i--) {
                if (drawLayer(scenes[i], 1.0, i)) { drawn = true; break; }
            }
        }
    }

    private drawParticles(ctx: CanvasRenderingContext2D, dw: number, dh: number, bassScale: number, deltaTime: number) {
        if (!this.particleSprite) return;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        // Batch draw - no state changes inside loop

        for (let i = 0; i < this.particleCount; i++) {
            const o = i * this.particleStride;

            // Physics
            const vy = this.particles[o + 3] * bassScale;
            this.particles[o + 1] += vy * deltaTime;
            this.particles[o + 0] += this.particles[o + 2] * deltaTime;
            this.particles[o + 6] += deltaTime * 2;

            if (this.particles[o + 1] < -20) {
                this.resetParticle(i, dw, dh, false);
            }

            const x = this.particles[o + 0];
            const y = this.particles[o + 1];
            const sizeBase = this.particles[o + 4];

            const size = sizeBase * (30 + bassScale * 10); // Scaled for sprite (previously radius in px, now destination size)
            // Sprite is 32x32. If we want a 5px radius dot (10px diameter), we draw at 10x10.
            // Old val was radius ~3px * scale. So diameter ~6px. 
            // Let's make them slightly larger and softer now.  "sizeBase" is 0.5-3.0.
            // Target diameter: 4px to 24px

            const renderSize = sizeBase * 6 * (0.8 + bassScale * 0.4);

            const alphaBase = this.particles[o + 5];
            const twinkle = Math.sin(this.particles[o + 6]) * 0.3 + 0.7;
            const alpha = alphaBase * twinkle;

            ctx.globalAlpha = alpha;
            // Draw image is much faster than arc+fill
            ctx.drawImage(this.particleSprite, x - renderSize / 2, y - renderSize / 2, renderSize, renderSize);
        }
        ctx.restore();
    }

    private drawSpectrum(ctx: CanvasRenderingContext2D, state: VisualizerState) {
        if (!state.audioData) return;
        const { width: dw, height: dh, audioData: data } = state;
        const count = 64;
        const step = Math.floor(data.length / count);
        const bw = dw / count;
        const gap = 2;

        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, 0.15)`;
        // Shadows are expensive, use sparingly. 
        // A single shadow setting for the whole batch is okay.
        ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
        ctx.shadowBlur = 10;

        // Optimization: Path batching? Rects are fast enough usually.
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
            let v = 0;
            for (let j = 0; j < step; j++) {
                v += data[i * step + j];
            }
            v /= step;

            const intensity = Math.pow(v / 255, 2.0);
            const bh = intensity * (dh * 0.25);

            if (bh > 2) {
                const x = i * bw + gap / 2;
                const y = dh - bh;
                const w = bw - gap;
                ctx.rect(x, y, w, bh);
            }
        }
        ctx.fill(); // Single fill call for all bars
        ctx.restore();
    }

    private drawLyrics(ctx: CanvasRenderingContext2D, state: VisualizerState) {
        const { width: dw, height: dh, currentTime: t, lyrics, bassScale } = state;

        const lyrIdx = lyrics.findIndex((l, i, arr) => {
            const nx = arr[i + 1];
            return t >= l.time && (!nx || t < nx.time);
        });

        if (lyrIdx < 0) return;

        const centerY = dh / 2;
        const baseSize = Math.min(dw * 0.08, 72);
        const lineHeight = baseSize * 1.3;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const maxTextWidth = dw * 0.85;

        // Pre-calculate gradient if possible? 
        // Gradient depends on text block height which changes. Hard to cache globally, but cheap enough to create per frame for 1 active line.

        for (let i = lyrIdx - 2; i <= lyrIdx + 2; i++) {
            if (i < 0 || i >= lyrics.length) continue;

            const line = lyrics[i];
            const offset = i - lyrIdx;
            const isCurrent = i === lyrIdx;

            let y = centerY + (offset * lineHeight * 1.8);

            if (isCurrent) {
                const floatOffset = Math.sin(t * 3.0) * (baseSize * 0.05);
                y += floatOffset;
            }

            // Optimization: check if off-screen (implied by loop range, but robust check is good)
            if (y < -100 || y > dh + 100) continue;

            ctx.save();
            ctx.translate(dw / 2, y);

            if (isCurrent) {
                const beatScale = 1.0 + Math.max(0, bassScale - 1.0) * 0.15;
                ctx.scale(beatScale, beatScale);

                const fontSize = baseSize;
                const font = `900 ${fontSize}px "Inter Tight", "Inter", sans-serif`;
                ctx.font = font;

                const wrapped = this.getWrappedText(ctx, line.text, maxTextWidth, font);
                const totalHeight = wrapped.lines.length * lineHeight;
                const topY = -(totalHeight / 2) + (lineHeight / 2);

                // Define the highlight progress for each letter or word
                // We'll use a clipping approach for the "filling" effect

                // 1. Draw Background (Dark/Stroke)
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 10;
                ctx.shadowOffsetY = 4;

                ctx.lineWidth = 10;
                ctx.strokeStyle = 'rgba(0,0,0, 0.8)';
                ctx.lineJoin = 'round';
                ctx.stroke(); // Placeholder if needed? No, we need per-line stroke

                wrapped.lines.forEach((wl, idx) => {
                    const ly = topY + (idx * lineHeight);
                    ctx.strokeText(wl.text, 0, ly);

                    // Base dim text
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                    ctx.fillText(wl.text, 0, ly);
                });

                // 2. Draw Active Highlight (Clipped)
                ctx.save();

                // Calculate progress within the line
                const nextLine = lyrics[i + 1];
                const lineDuration = nextLine ? nextLine.time - line.time : 5;
                const lineProgress = Math.min(1, Math.max(0, (t - line.time) / lineDuration));

                // If we have word timing, we can be much more precise
                let highlightWidth = 0;
                if (line.words && line.words.length > 0) {
                    // Find which word we are on
                    const currentWordIdx = line.words.findIndex((w, wi, arr) => {
                        const nw = arr[wi + 1];
                        return t >= w.time && (!nw || t < nw.time);
                    });

                    if (currentWordIdx >= 0) {
                        const cw = line.words[currentWordIdx];
                        const nw = line.words[currentWordIdx + 1];
                        const wordDuration = nw ? nw.time - cw.time : (line.time + lineDuration - cw.time);
                        const wordProgress = Math.min(1, Math.max(0, (t - cw.time) / wordDuration));

                        // Calculate total width of previous words + progress in current word
                        // This is tricky with wrapped lines. Let's simplify: 
                        // Highlight the words that have already passed.

                        const gradient = ctx.createLinearGradient(-maxTextWidth / 2, 0, maxTextWidth / 2, 0);
                        if (state.concept?.palette && state.concept.palette.length >= 3) {
                            const p = state.concept.palette;
                            gradient.addColorStop(0, p[0]);
                            gradient.addColorStop(0.5, p[1]);
                            gradient.addColorStop(1, p[2]);
                        } else {
                            gradient.addColorStop(0, '#FFF5C3');
                            gradient.addColorStop(0.5, '#FDC830');
                            gradient.addColorStop(1, '#F37335');
                        }
                        ctx.fillStyle = gradient;

                        let currentTextIndex = 0;
                        wrapped.lines.forEach((wl, lIdx) => {
                            const ly = topY + (lIdx * lineHeight);
                            const lineWords = wl.text.split(/\s+/).filter(Boolean);
                            let xOffset = -ctx.measureText(wl.text).width / 2;

                            lineWords.forEach(word => {
                                // Find this word in the line.words array
                                // This is a bit fragile if words repeat, but okay for visualizer
                                const wordInfo = line.words?.find((w, wi) => wi >= currentTextIndex && w.text.toLowerCase().includes(word.toLowerCase()));

                                if (wordInfo) {
                                    const isPassed = t >= wordInfo.time;
                                    const isCurrent = currentWordIdx >= 0 && line.words?.[currentWordIdx] === wordInfo;

                                    if (isPassed) {
                                        ctx.save();
                                        if (isCurrent) {
                                            // Progressive highlight for the current word
                                            const wWidth = ctx.measureText(word).width;
                                            const nw = line.words?.[currentWordIdx + 1];
                                            const wDur = nw ? nw.time - wordInfo.time : 0.5;
                                            const wProg = Math.min(1, (t - wordInfo.time) / wDur);

                                            ctx.beginPath();
                                            ctx.rect(xOffset, ly - lineHeight / 2, wWidth * wProg, lineHeight);
                                            ctx.clip();
                                        }
                                        ctx.fillText(word, xOffset + ctx.measureText(word).width / 2, ly); // Use center alignment compensation
                                        ctx.restore();
                                    }
                                    currentTextIndex++;
                                }
                                xOffset += ctx.measureText(word + " ").width;
                            });
                        });
                    }
                } else {
                    // Fallback to simple line-based linear clip if no word timing
                    const clipWidth = maxTextWidth * lineProgress;
                    ctx.beginPath();
                    ctx.rect(-maxTextWidth / 2, -dh, maxTextWidth * lineProgress, dh * 2);
                    ctx.clip();

                    const gradient = ctx.createLinearGradient(-maxTextWidth / 2, topY - lineHeight, maxTextWidth / 2, topY + totalHeight + lineHeight);
                    if (state.concept?.palette && state.concept.palette.length >= 3) {
                        const palette = state.concept.palette;
                        gradient.addColorStop(0.0, palette[0]);
                        gradient.addColorStop(0.5, palette[1]);
                        gradient.addColorStop(1.0, palette[2]);
                    } else {
                        gradient.addColorStop(0.0, '#FFEFBA');
                        gradient.addColorStop(0.2, '#FFFFFF');
                        gradient.addColorStop(0.4, '#FDC830');
                        gradient.addColorStop(0.6, '#F37335');
                        gradient.addColorStop(0.8, '#FDC830');
                        gradient.addColorStop(1.0, '#FFF5C3');
                    }
                    ctx.fillStyle = gradient;

                    wrapped.lines.forEach((wl, idx) => {
                        const ly = topY + (idx * lineHeight);
                        ctx.fillText(wl.text, 0, ly);
                    });
                }
                ctx.restore();

            } else {
                const dist = Math.abs(offset);
                const opacity = Math.max(0, 0.4 - (dist * 0.15));

                // Skip if invisible
                if (opacity < 0.05) {
                    ctx.restore();
                    continue;
                }

                const fontSize = baseSize * 0.6;
                const font = `700 ${fontSize}px "Inter", sans-serif`;
                ctx.font = font;

                const smallLH = fontSize * 1.4;
                const wrapped = this.getWrappedText(ctx, line.text, maxTextWidth * 0.9, font);
                const totalHeight = wrapped.lines.length * smallLH;
                const topY = -(totalHeight / 2) + (smallLH / 2);

                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;

                wrapped.lines.forEach((l, idx) => {
                    const ly = topY + (idx * smallLH);
                    ctx.fillText(l.text, 0, ly);
                });
            }

            ctx.restore();
        }
    }

    private getWrappedText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, font: string): CachedTextLayout {
        const key = `${text}-${maxWidth}-${font}`;
        if (this.textCache.has(key)) return this.textCache.get(key)!;

        // Optimization: Approximate check before measure? No, simpler to just measure.
        const words = text.split(' ');
        const lines: WrappedLine[] = [];
        let currentLine = words[0];

        // Optimization: Use Context2D measureText directly
        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine + " " + word;
            // Note: ctx.font must be set (it is in calling function)
            const metrics = ctx.measureText(testLine);
            if (metrics.width < maxWidth) {
                currentLine = testLine;
            } else {
                lines.push({ text: currentLine, width: ctx.measureText(currentLine).width });
                currentLine = word;
            }
        }
        lines.push({ text: currentLine, width: ctx.measureText(currentLine).width });

        const result = { width: maxWidth, lines, font };
        if (this.textCache.size > 100) this.textCache.clear();
        this.textCache.set(key, result);
        return result;
    }

    private drawWatermark(ctx: CanvasRenderingContext2D, state: VisualizerState) {
        const { width: dw, height: dh, currentTime: t, watermarkText: wmText } = state;
        if (!wmText) return;

        const wmCycle = t % 15;
        let alpha = 0;
        if (wmCycle < 1) alpha = wmCycle;
        else if (wmCycle < 6) alpha = 1;
        else if (wmCycle < 7) alpha = 1 - (wmCycle - 6);

        if (alpha <= 0) return;

        ctx.save();
        ctx.globalAlpha = alpha * 0.7;
        ctx.font = '800 20px "Inter", sans-serif';
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 4;

        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(wmText, dw - 30, dh - 30);

        ctx.restore();
    }
}
