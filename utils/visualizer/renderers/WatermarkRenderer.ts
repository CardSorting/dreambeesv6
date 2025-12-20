import { CanvasUtils } from '../utils/CanvasUtils';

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
        const fontSize = 20;
        ctx.font = `800 ${fontSize}px "Inter", sans-serif`;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";

        CanvasUtils.drawStrokedText(
            ctx,
            wmText,
            dw - 30,
            dh - 30,
            fontSize,
            "rgba(255, 255, 255, 0.8)",
            "rgba(0, 0, 0, 0.5)",
            0.1
        );

        ctx.restore();
    }
}
