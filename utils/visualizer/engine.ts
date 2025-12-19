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

export class VisualizerEngine {
    private particles: Float32Array;
    private particleCount = 150;
    private particleStride = 7;

    constructor() {
        this.particles = new Float32Array(this.particleCount * this.particleStride);
        this.initParticles(1920, 1080);
    }

    private initParticles(w: number, h: number) {
        for (let i = 0; i < this.particleCount; i++) {
            const o = i * this.particleStride;
            this.particles[o + 0] = Math.random() * w;
            this.particles[o + 1] = Math.random() * h;
            this.particles[o + 2] = (Math.random() - 0.5) * 0.5;
            this.particles[o + 3] = -(Math.random() * 0.5 + 0.2);
            this.particles[o + 4] = Math.random() * 2 + 0.5;
            this.particles[o + 5] = Math.random() * 0.5 + 0.1;
            this.particles[o + 6] = Math.random() * 100;
        }
    }

    public render(
        ctx: any,
        state: VisualizerState,
        getImage: (url: string) => any
    ) {
        const { width: dw, height: dh, bassScale, deltaTime, dpr } = state;

        // Apply High-DPI scale
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 1. Clear
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, dw, dh);

        // 2. Background
        this.drawBackground(ctx, state, getImage);

        // 3. Particles
        this.drawParticles(ctx, dw, dh, bassScale, deltaTime);

        // 4. Spectrum
        this.drawSpectrum(ctx, state);

        // 5. Lyrics
        this.drawLyrics(ctx, state);

        // 6. Watermark
        this.drawWatermark(ctx, state);
    }

    private drawBackground(ctx: any, state: VisualizerState, getImage: (url: string) => any) {
        const { width: dw, height: dh, currentTime: t, bassScale, scenes } = state;
        const sceneIndex = scenes.reduce((acc, sc, idx) => t >= sc.time ? idx : acc, 0);
        const cur = scenes[sceneIndex];
        const prev = scenes[sceneIndex - 1];

        const drawLayer = (sc: Scene, opacity: number, idx: number) => {
            if (!sc.imageUrl) return false;
            const img = getImage(sc.imageUrl);
            if (!img) return false;
            const duration = 20; const zoomFactor = 0.15;
            const progress = ((t - sc.time) % duration) / duration;
            let scale, tx;
            if (idx % 2 === 0) {
                scale = 1.0 + (progress * zoomFactor); tx = -(progress * (dw * 0.05));
            } else {
                scale = (1.0 + zoomFactor) - (progress * zoomFactor); tx = -((1 - progress) * (dw * 0.05));
            }
            const s = scale * bassScale;
            const r = Math.max(dw / img.width, dh / img.height);
            const sw = img.width * r * s; const sh = img.height * r * s;
            ctx.save(); ctx.globalAlpha = opacity;
            ctx.drawImage(img, 0, 0, img.width, img.height, (dw - sw) / 2 + tx, (dh - sh) / 2, sw, sh);
            ctx.restore();
            return true;
        };

        let drawn = false;
        if (cur && cur.imageUrl) {
            const fade = 2.0; const inSc = t - cur.time;
            if (prev && inSc < fade) {
                if (drawLayer(prev, 1.0, sceneIndex - 1)) {
                    const x = Math.max(0, Math.min(1, inSc / fade));
                    const stepVal = x * x * (3 - 2 * x);
                    drawLayer(cur, stepVal, sceneIndex); drawn = true;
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

    private drawParticles(ctx: any, dw: number, dh: number, bassScale: number, deltaTime: number) {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(255, 230, 180, 0.4)`;
        for (let i = 0; i < this.particleCount; i++) {
            const o = i * this.particleStride;
            this.particles[o + 1] += this.particles[o + 3] * bassScale * deltaTime;
            this.particles[o + 0] += this.particles[o + 2] * deltaTime;
            this.particles[o + 6] -= 0.1 * deltaTime;
            if (this.particles[o + 1] < -20) { this.particles[o + 1] = dh + 20; this.particles[o + 0] = Math.random() * dw; }
            const sz = this.particles[o + 4] * (bassScale * 0.8 + 0.2);
            ctx.beginPath(); ctx.arc(this.particles[o + 0], this.particles[o + 1], sz, 0, Math.PI * 2);
            ctx.globalAlpha = this.particles[o + 5] * Math.min(1, this.particles[o + 6] / 10);
            ctx.fill();
        }
        ctx.restore();
    }

    private drawSpectrum(ctx: any, state: VisualizerState) {
        if (!state.audioData) return;
        const { width: dw, height: dh, audioData: data } = state;
        const count = 100; const step = Math.floor(data.length / count);
        const bw = dw / count; ctx.fillStyle = `rgba(255, 255, 255, 0.25)`;
        for (let i = 0; i < count; i++) {
            let v = 0; for (let j = 0; j < step; j++) v += data[i * step + j];
            v /= step;
            const bh = Math.pow(v / 255, 1.7) * (dh * 0.3);
            if (bh > 1) { ctx.fillRect(i * bw, dh - bh, bw - 1, bh); }
        }
    }

    private drawLyrics(ctx: any, state: VisualizerState) {
        const { width: dw, height: dh, currentTime: t, lyrics, bassScale } = state;
        const lyrIdx = lyrics.findIndex((l, i, arr) => {
            const nx = arr[i + 1]; return t >= l.time && (!nx || t < nx.time);
        });
        if (lyrIdx < 0) return;
        const centerY = dh / 2; const bSize = Math.min(dw * 0.09, 64);
        const lHeight = bSize * 1.15; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = lyrIdx - 2; i <= lyrIdx + 2; i++) {
            if (i < 0 || i >= lyrics.length) continue;
            const line = lyrics[i]; const off = i - lyrIdx; const y = centerY + (off * lHeight * 2.5);
            if (i === lyrIdx) {
                const sc = 1.0 + (bassScale - 1) * 0.15; ctx.save();
                ctx.translate(dw / 2, y); ctx.scale(sc, sc);
                ctx.shadowColor = 'rgba(255, 200, 50, 0.8)'; ctx.shadowBlur = 40 * bassScale;
                ctx.font = `900 ${bSize}px Inter, sans-serif`; ctx.fillStyle = "white";
                ctx.fillText(line.text, 0, 0); ctx.restore();
            } else {
                ctx.save(); ctx.translate(dw / 2, y);
                const opacity = Math.max(0, 0.45 - Math.abs(off) * 0.15);
                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
                ctx.font = `700 ${bSize * 0.7}px Inter, sans-serif`;
                ctx.fillText(line.text, 0, 0); ctx.restore();
            }
        }
    }

    private drawWatermark(ctx: any, state: VisualizerState) {
        const { width: dw, height: dh, currentTime: t, watermarkText: wmText } = state;
        if (!wmText) return;
        const wmCycle = t % 10;
        const wmAlpha = wmCycle < 0.5 ? wmCycle / 0.5 : (wmCycle > 4.5 && wmCycle < 5.0 ? (5.0 - wmCycle) / 0.5 : (wmCycle > 5.0 && wmCycle < 5.5 ? (wmCycle - 5.0) / 0.5 : (wmCycle > 9.5 ? (10.0 - wmCycle) / 0.5 : 1.0)));
        ctx.save(); ctx.globalAlpha = wmAlpha * 0.8;
        ctx.font = '900 24px Inter, sans-serif'; ctx.fillStyle = "white";
        ctx.textAlign = wmCycle < 5 ? "left" : "right";
        ctx.fillText(wmText, wmCycle < 5 ? 20 : dw - 20, wmCycle < 5 ? 60 : dh - 20);
        ctx.restore();
    }
}
