export class WatermarkRenderer {
    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        dw: number,
        dh: number,
        t: number,
        wmText: string
    ) {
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
