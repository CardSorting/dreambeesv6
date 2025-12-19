// Visualizer Web Worker - Universal Engine Platform
// Implements the same VisualizerEngine as the main thread for 100% parity

class VisualizerEngine {
    constructor() {
        this.particleCount = 150;
        this.particleStride = 7;
        this.particles = new Float32Array(this.particleCount * this.particleStride);
        this.initParticles(1920, 1080);
    }

    initParticles(w, h) {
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

    render(ctx, state, getImage) {
        const { width: dw, height: dh, bassScale, deltaTime } = state;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, dw, dh);

        this.drawBackground(ctx, state, getImage);
        this.drawParticles(ctx, dw, dh, bassScale, deltaTime);
        this.drawSpectrum(ctx, state);
        this.drawLyrics(ctx, state);
        this.drawWatermark(ctx, state);
    }

    drawBackground(ctx, state, getImage) {
        const { width: dw, height: dh, currentTime: t, bassScale, scenes } = state;
        const sceneIndex = scenes.reduce((acc, sc, idx) => t >= sc.time ? idx : acc, 0);
        const cur = scenes[sceneIndex];
        const prev = scenes[sceneIndex - 1];

        const drawLayer = (sc, opacity, idx) => {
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
                    const step = x * x * (3 - 2 * x);
                    drawLayer(cur, step, sceneIndex); drawn = true;
                }
            }
            if (!drawn) drawn = drawLayer(cur, 1.0, sceneIndex);
        }
        if (!drawn) {
            for (let i = sceneIndex - 1; i >= 0; i--) {
                if (drawLayer(state.scenes[i], 1.0, i)) { drawn = true; break; }
            }
        }
    }

    drawParticles(ctx, dw, dh, bassScale, deltaTime) {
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

    drawSpectrum(ctx, state) {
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

    drawLyrics(ctx, state) {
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

    drawWatermark(ctx, state) {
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

// Worker Infrastructure
const engine = new VisualizerEngine();
let canvas = null;
let ctx = null;
let dpr = 1;
const imageMap = new Map();
const state = {
    width: 0, height: 0, currentTime: 0,
    lyrics: [], scenes: [], watermarkText: "",
    bassScale: 1.0, deltaTime: 1, lastNow: 0, audioData: null
};

onmessage = (e) => {
    const { type, payload } = e.data;
    switch (type) {
        case 'INIT':
            canvas = payload.canvas;
            ctx = canvas.getContext('2d', { alpha: false });
            state.width = payload.width;
            state.height = payload.height;
            dpr = payload.dpr || 1;
            requestAnimationFrame(renderLoop);
            break;
        case 'RESIZE':
            state.width = payload.width;
            state.height = payload.height;
            dpr = payload.dpr || 1;
            if (canvas) { canvas.width = state.width * dpr; canvas.height = state.height * dpr; }
            break;
        case 'SYNC':
            Object.assign(state, payload);
            break;
        case 'AUDIO_DATA':
            state.audioData = payload;
            let en = 0; for (let i = 0; i < 8; i++) en += payload[i];
            state.bassScale = 1.0 + (en / 2040) * 0.2;
            break;
        case 'ADD_BITMAP':
            imageMap.set(payload.url, payload.bitmap);
            break;
    }
};

const renderLoop = (now) => {
    if (!ctx) return;
    state.deltaTime = state.lastNow ? (now - state.lastNow) / 16.67 : 1;
    state.lastNow = now;
    engine.render(ctx, state, (url) => imageMap.get(url));
    requestAnimationFrame(renderLoop);
};
