export class ParticleSystem {
    private particles: Float32Array;
    private particleCount = 200;
    private particleStride = 7;
    private particleSprite: HTMLCanvasElement | OffscreenCanvas | null = null;

    constructor() {
        this.particles = new Float32Array(this.particleCount * this.particleStride);
        this.initParticles(1920, 1080);
        this.createParticleSprite();
    }

    private createParticleSprite() {
        if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') return;

        const size = 32;
        let canvas: HTMLCanvasElement | OffscreenCanvas;

        if (typeof document !== 'undefined') {
            canvas = document.createElement('canvas');
        } else {
            canvas = new OffscreenCanvas(size, size);
        }

        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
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
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        dw: number,
        dh: number,
        bassScale: number,
        deltaTime: number
    ) {
        if (!this.particleSprite) return;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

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

            const renderSize = sizeBase * 6 * (0.8 + bassScale * 0.4);

            const alphaBase = this.particles[o + 5];
            const twinkle = Math.sin(this.particles[o + 6]) * 0.3 + 0.7;
            const alpha = alphaBase * twinkle;

            ctx.globalAlpha = alpha;
            ctx.drawImage(this.particleSprite, x - renderSize / 2, y - renderSize / 2, renderSize, renderSize);
        }
        ctx.restore();
    }
}
