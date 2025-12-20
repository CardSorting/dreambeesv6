export class SpectrumRenderer {
    private readonly BARS_COUNT = 64;
    private readonly GAP = 2;
    private readonly DECAY = 0.8; // Potential for future smoothing

    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        dw: number,
        dh: number,
        audioData: Uint8Array | null
    ) {
        if (!audioData) return;

        const dataLen = audioData.length;
        const step = Math.floor(dataLen / this.BARS_COUNT);
        const barWidth = dw / this.BARS_COUNT;

        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
        ctx.shadowBlur = 10;

        ctx.beginPath();
        for (let i = 0; i < this.BARS_COUNT; i++) {
            let sum = 0;
            const startIdx = i * step;
            for (let j = 0; j < step; j++) {
                sum += audioData[startIdx + j];
            }
            const avg = sum / step;

            const intensity = Math.pow(avg / 255, 2.0);
            const barHeight = intensity * (dh * 0.25);

            if (barHeight > 2) {
                const x = i * barWidth + this.GAP / 2;
                const y = dh - barHeight;
                const width = barWidth - this.GAP;
                ctx.rect(x, y, width, barHeight);
            }
        }
        ctx.fill();
        ctx.restore();
    }
}
