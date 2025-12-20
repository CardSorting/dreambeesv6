import { Scene, LyricLine } from '../../types';

export interface VisualizerState {
    width: number;
    height: number;
    currentTime: number;
    lyrics: LyricLine[];
    scenes: Scene[];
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
    private particleCount = 200; // Increased for density
    private particleStride = 7;

    // Cache for wrapped text to avoid re-measuring every frame
    private textCache: Map<string, CachedTextLayout> = new Map();
    private lastWidth = 0;
    private lastHeight = 0;

    constructor() {
        this.particles = new Float32Array(this.particleCount * this.particleStride);
        this.initParticles(1920, 1080);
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
        this.particles[o + 3] = -(Math.random() * 0.5 + 0.5); // vy (faster upward)
        this.particles[o + 4] = Math.random() * 2.5 + 0.5; // size
        this.particles[o + 5] = Math.random() * 0.5 + 0.2; // alpha base
        this.particles[o + 6] = Math.random() * 100; // phase
    }

    public render(
        ctx: CanvasRenderingContext2D,
        state: VisualizerState,
        getImage: (url: string) => HTMLImageElement | undefined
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

        // 1. Clear with deep fade for trail effect if desired, but clean clear is better for sharp text
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, dw, dh);

        // 2. Background (Cinematic)
        this.drawBackground(ctx, state, getImage);

        // 3. Particles (Depth)
        this.drawParticles(ctx, dw, dh, bassScale, deltaTime);

        // 4. Spectrum (Subtle)
        this.drawSpectrum(ctx, state);

        // 5. Lyrics (Centerpiece)
        this.drawLyrics(ctx, state);

        // 6. Watermark
        this.drawWatermark(ctx, state);
    }

    private drawBackground(ctx: CanvasRenderingContext2D, state: VisualizerState, getImage: (url: string) => HTMLImageElement | undefined) {
        const { width: dw, height: dh, currentTime: t, bassScale, scenes } = state;
        const sceneIndex = scenes.reduce((acc, sc, idx) => t >= sc.time ? idx : acc, 0);
        const cur = scenes[sceneIndex];
        const prev = scenes[sceneIndex - 1];

        const drawLayer = (sc: Scene, opacity: number, idx: number) => {
            if (!sc.imageUrl) return false;
            const img = getImage(sc.imageUrl);
            if (!img) return false;
            const duration = 20;
            const zoomAmount = 0.2; // Stronger zoom
            const progress = ((t - sc.time) % duration) / duration;

            // Ken Burns Effect
            let scale, tx, ty;
            const seed = idx * 13.0; // Pseudorandom based on index

            if (idx % 2 === 0) {
                // Pan Right + Zoom In
                scale = 1.05 + (progress * zoomAmount);
                tx = -(progress * (dw * 0.08));
                ty = -(progress * (dh * 0.05));
            } else {
                // Pan Left + Zoom Out (start zoomed)
                scale = (1.05 + zoomAmount) - (progress * zoomAmount);
                tx = -((1 - progress) * (dw * 0.08));
                ty = -((1 - progress) * (dh * 0.05));
            }

            const bassKick = (bassScale - 1.0) * 0.02;
            scale += bassKick;

            const r = Math.max(dw / img.width, dh / img.height);
            const sw = img.width * r * scale;
            const sh = img.height * r * scale;

            // Center anchor for scaling
            const cx = (dw - sw) / 2 + tx;
            const cy = (dh - sh) / 2 + ty;

            ctx.save();
            ctx.globalAlpha = opacity;
            // Slight vignette per layer
            ctx.drawImage(img, 0, 0, img.width, img.height, cx, cy, sw, sh);

            // Darken inactive background layers slightly more
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(0, 0, dw, dh);

            ctx.restore();
            return true;
        };

        let drawn = false;
        if (cur && cur.imageUrl) {
            const fade = 2.5; // Longer, cinematic crossfade
            const inSc = t - cur.time;
            if (prev && inSc < fade) {
                if (drawLayer(prev, 1.0, sceneIndex - 1)) {
                    // Smoothstep cubic interpolation for fade
                    const x = Math.max(0, Math.min(1, inSc / fade));
                    const alpha = x * x * (3 - 2 * x);
                    drawLayer(cur, alpha, sceneIndex);
                    drawn = true;
                }
            }
            if (!drawn) drawn = drawLayer(cur, 1.0, sceneIndex);
        }

        // Fallback to previous usage if current fails to draw
        if (!drawn) {
            for (let i = sceneIndex - 1; i >= 0; i--) {
                if (drawLayer(scenes[i], 1.0, i)) { drawn = true; break; }
            }
        }
    }

    private drawParticles(ctx: CanvasRenderingContext2D, dw: number, dh: number, bassScale: number, deltaTime: number) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        for (let i = 0; i < this.particleCount; i++) {
            const o = i * this.particleStride;

            // Physics
            const vy = this.particles[o + 3] * bassScale; // Bass accelerates upward movement
            this.particles[o + 1] += vy * deltaTime;
            this.particles[o + 0] += this.particles[o + 2] * deltaTime; // drift
            this.particles[o + 6] += deltaTime * 2; // phase animation

            // Reset if out of bounds
            if (this.particles[o + 1] < -20) {
                this.resetParticle(i, dw, dh, false);
            }

            const x = this.particles[o + 0];
            const y = this.particles[o + 1];
            const sizeBase = this.particles[o + 4];

            // Pulse size with bass
            const size = sizeBase * (0.8 + bassScale * 0.4);
            const alphaBase = this.particles[o + 5];

            // Twinkle
            const twinkle = Math.sin(this.particles[o + 6]) * 0.3 + 0.7;
            const alpha = alphaBase * twinkle;

            // Depth of field simulation: larger particles are blurrier (out of focus close) or sharper?
            // Let's make larger particles brighter (bokeh)
            ctx.fillStyle = `rgba(255, 230, 150, ${alpha})`;

            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    private drawSpectrum(ctx: CanvasRenderingContext2D, state: VisualizerState) {
        if (!state.audioData) return;
        const { width: dw, height: dh, audioData: data } = state;
        const count = 64; // Fewer bars, wider
        const step = Math.floor(data.length / count);
        const bw = dw / count;
        const gap = 2;

        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, 0.15)`;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
        ctx.shadowBlur = 10;

        for (let i = 0; i < count; i++) {
            let v = 0;
            for (let j = 0; j < step; j++) {
                v += data[i * step + j];
            }
            v /= step;

            // Cubic easing for volume
            const intensity = Math.pow(v / 255, 2.0);
            const bh = intensity * (dh * 0.25);

            if (bh > 2) {
                // Rounded tops
                const x = i * bw + gap / 2;
                const y = dh - bh;
                const w = bw - gap;

                ctx.fillRect(x, y, w, bh);
            }
        }
        ctx.restore();
    }

    private drawLyrics(ctx: CanvasRenderingContext2D, state: VisualizerState) {
        const { width: dw, height: dh, currentTime: t, lyrics, bassScale } = state;

        // Find current lyric index with a bit of "look ahead" logic if needed, 
        // but standard time window is usually fine.
        const lyrIdx = lyrics.findIndex((l, i, arr) => {
            const nx = arr[i + 1];
            return t >= l.time && (!nx || t < nx.time);
        });

        if (lyrIdx < 0) return;

        const centerY = dh / 2;
        // Responsive font sizing
        const baseSize = Math.min(dw * 0.08, 72);
        const lineHeight = baseSize * 1.3;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const maxTextWidth = dw * 0.85;

        // Render window: active line + neighbors
        for (let i = lyrIdx - 2; i <= lyrIdx + 2; i++) {
            if (i < 0 || i >= lyrics.length) continue;

            const line = lyrics[i];
            const offset = i - lyrIdx;

            // Layout preparation
            const isCurrent = i === lyrIdx;

            // Calculate smooth vertical offset
            let y = centerY + (offset * lineHeight * 1.8);

            // Floating animation for active line
            if (isCurrent) {
                const floatOffset = Math.sin(t * 3.0) * (baseSize * 0.05);
                y += floatOffset;
            }

            ctx.save();
            ctx.translate(dw / 2, y);

            if (isCurrent) {
                // --- ACTIVE LINE RENDERING ---

                // Beat scale impulse
                const beatScale = 1.0 + Math.max(0, bassScale - 1.0) * 0.15;
                ctx.scale(beatScale, beatScale);

                // Config
                const fontSize = baseSize;
                const font = `900 ${fontSize}px "Inter Tight", "Inter", sans-serif`;
                ctx.font = font;

                // Get Wrapped Text
                const wrapped = this.getWrappedText(ctx, line.text, maxTextWidth, font);
                const totalHeight = wrapped.lines.length * lineHeight;
                const topY = -(totalHeight / 2) + (lineHeight / 2);

                // 1. Drop Shadows for depth
                // Ambient shadow
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 10;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 4;

                // 2. Stroke (Backing)
                ctx.lineWidth = 8;
                ctx.strokeStyle = 'rgba(0,0,0, 0.8)';
                ctx.lineJoin = 'round';
                ctx.miterLimit = 2;

                wrapped.lines.forEach((l, idx) => {
                    const ly = topY + (idx * lineHeight);
                    ctx.strokeText(l.text, 0, ly);
                });

                // Reset shadows for gradient fill to avoid messy blur
                ctx.shadowColor = 'rgba(255, 180, 50, 0.4)'; // Glow
                ctx.shadowBlur = 30 * bassScale;
                ctx.shadowOffsetY = 0;

                // 3. Luxurious Gradient Fill
                // Create gradient relative to the text block
                const gradient = ctx.createLinearGradient(-maxTextWidth / 2, topY - lineHeight, maxTextWidth / 2, topY + totalHeight + lineHeight);
                // Angular/Linear combo effect simulation
                gradient.addColorStop(0.0, '#FFEFBA'); // Pale Gold
                gradient.addColorStop(0.2, '#FFFFFF'); // Shinier White
                gradient.addColorStop(0.4, '#FDC830'); // Gold
                gradient.addColorStop(0.6, '#F37335'); // Orange/Copper
                gradient.addColorStop(0.8, '#FDC830'); // Gold return
                gradient.addColorStop(1.0, '#FFF5C3');

                ctx.fillStyle = gradient;

                // Draw Fill
                wrapped.lines.forEach((l, idx) => {
                    const ly = topY + (idx * lineHeight);
                    ctx.fillText(l.text, 0, ly);
                });

            } else {
                // --- INACTIVE LINE RENDERING ---
                const dist = Math.abs(offset);
                const opacity = Math.max(0, 0.4 - (dist * 0.15));
                const blur = dist * 2;

                const fontSize = baseSize * 0.6;
                const font = `700 ${fontSize}px "Inter", sans-serif`;
                ctx.font = font;

                const smallLH = fontSize * 1.4;
                const wrapped = this.getWrappedText(ctx, line.text, maxTextWidth * 0.9, font);
                const totalHeight = wrapped.lines.length * smallLH;
                const topY = -(totalHeight / 2) + (smallLH / 2);

                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
                // Render shadow only, or filtered? 
                // Context filter is expensive, simplify to transparent text

                wrapped.lines.forEach((l, idx) => {
                    const ly = topY + (idx * smallLH);
                    ctx.fillText(l.text, 0, ly);
                });
            }

            ctx.restore();
        }
    }

    private getWrappedText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, font: string): CachedTextLayout {
        // Cache key includes font to handle scale changes
        const key = `${text}-${maxWidth}-${font}`;

        if (this.textCache.has(key)) {
            return this.textCache.get(key)!;
        }

        const words = text.split(' ');
        const lines: WrappedLine[] = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine + " " + word;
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
        // Simple cache size management
        if (this.textCache.size > 100) {
            this.textCache.clear();
        }
        this.textCache.set(key, result);
        return result;
    }

    private drawWatermark(ctx: CanvasRenderingContext2D, state: VisualizerState) {
        const { width: dw, height: dh, currentTime: t, watermarkText: wmText } = state;
        if (!wmText) return;

        // Cycle every 15 seconds
        const wmCycle = t % 15;
        // Fade in/out logic
        let alpha = 0;
        if (wmCycle < 1) alpha = wmCycle;
        else if (wmCycle < 6) alpha = 1;
        else if (wmCycle < 7) alpha = 1 - (wmCycle - 6);

        if (alpha <= 0) return;

        ctx.save();
        ctx.globalAlpha = alpha * 0.7; // subtle
        ctx.font = '800 20px "Inter", sans-serif';
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 4;

        // Position bottom right
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(wmText, dw - 30, dh - 30);

        ctx.restore();
    }
}
