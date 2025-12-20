export class SpectrumRenderer {
    private count = 64;
    private shadowColor = 'rgba(255, 255, 255, 0.2)';
    private shadowBlur = 10;
    private gap = 2;

    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        dw: number,
        dh: number,
        audioData: Uint8Array | null
    ) {
        if (!audioData) return;

        const data = audioData;
        const step = Math.floor(data.length / this.count);
        const bw = dw / this.count;

        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, 0.15)`;
        ctx.shadowColor = this.shadowColor;
        ctx.shadowBlur = this.shadowBlur;

        ctx.beginPath();
        for (let i = 0; i < this.count; i++) {
            let v = 0;
            for (let j = 0; j < step; j++) {
                v += data[i * step + j];
            }
            v /= step;

            const intensity = Math.pow(v / 255, 2.0);
            const bh = intensity * (dh * 0.25);

            if (bh > 2) {
                const x = i * bw + this.gap / 2;
                const y = dh - bh;
                const w = bw - this.gap;
                ctx.rect(x, y, w, bh);
            }
        }
        ctx.fill();
        ctx.restore();
    }
}
