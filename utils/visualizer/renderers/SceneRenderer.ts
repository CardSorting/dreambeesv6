import { Scene } from '../../../types';
import { smoothstep } from '../utils/MathUtils';

export class SceneRenderer {
    private lastSceneIndex: number = -1;
    private transitionFade = 2.5;

    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        dw: number,
        dh: number,
        t: number,
        bassScale: number,
        scenes: Scene[],
        getImage: (url: string) => HTMLImageElement | ImageBitmap | null | undefined
    ) {
        const sceneIndex = scenes.reduce((acc, sc, idx) => t >= sc.time ? idx : acc, 0);
        const cur = scenes[sceneIndex];
        const prev = scenes[sceneIndex - 1];

        const drawLayer = (sc: Scene, opacity: number, idx: number) => {
            if (!sc.imageUrl) return false;
            const img = getImage(sc.imageUrl);
            if (!img) return false;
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

            // Darken overlay
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(0, 0, dw, dh);

            ctx.restore();
            return true;
        };

        let drawn = false;
        if (cur && cur.imageUrl) {
            const inSc = t - cur.time;
            if (prev && inSc < this.transitionFade) {
                if (drawLayer(prev, 1.0, sceneIndex - 1)) {
                    const x = Math.max(0, Math.min(1, inSc / this.transitionFade));
                    const alpha = smoothstep(x);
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
}
