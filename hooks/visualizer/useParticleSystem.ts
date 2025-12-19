import { useRef, useEffect } from 'react';

const PARTICLE_STRIDE = 7;
const PARTICLE_COUNT = 150;

export const useParticleSystem = (width: number, height: number) => {
    const particlesRef = useRef<Float32Array | null>(null);

    useEffect(() => {
        if (!particlesRef.current) {
            const p = new Float32Array(PARTICLE_COUNT * PARTICLE_STRIDE);
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                const offset = i * PARTICLE_STRIDE;
                p[offset + 0] = Math.random() * width;      // x
                p[offset + 1] = Math.random() * height;     // y
                p[offset + 2] = (Math.random() - 0.5) * 0.5; // vx
                p[offset + 3] = -(Math.random() * 0.5 + 0.2); // vy
                p[offset + 4] = Math.random() * 2 + 0.5;    // size
                p[offset + 5] = Math.random() * 0.5 + 0.1;  // alpha
                p[offset + 6] = Math.random() * 100;        // life
            }
            particlesRef.current = p;
        }
    }, [width, height]);

    const renderParticles = (
        ctx: CanvasRenderingContext2D,
        dw: number,
        dh: number,
        bassScale: number,
        deltaTime: number
    ) => {
        const p = particlesRef.current;
        if (!p) return;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(255, 230, 180, 0.4)`;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const o = i * PARTICLE_STRIDE;

            // Update physics with deltaTime
            p[o + 1] += p[o + 3] * bassScale * deltaTime; // y
            p[o + 0] += p[o + 2] * deltaTime;             // x
            p[o + 6] -= 0.1 * deltaTime;                  // life

            if (p[o + 1] < -20) {
                p[o + 1] = dh + 20;
                p[o + 0] = Math.random() * dw;
            }
            if (p[o + 0] < -20) p[o + 0] = dw + 20;
            if (p[o + 0] > dw + 20) p[o + 0] = -20;

            const size = p[o + 4] * (bassScale * 0.8 + 0.2);
            ctx.beginPath();
            ctx.arc(p[o + 0], p[o + 1], size, 0, Math.PI * 2);
            ctx.globalAlpha = p[o + 5] * Math.min(1, p[o + 6] / 10);
            ctx.fill();
        }

        ctx.restore();
    };

    return { renderParticles };
};
