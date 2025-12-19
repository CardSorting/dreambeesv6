import { Scene, LyricLine } from '../../types';
import { calculateKenBurns, smoothstep } from './rendering';

export const drawPlaceholderLayer = (
    ctx: CanvasRenderingContext2D,
    dw: number,
    dh: number
) => {
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, dw, dh);
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 42px Inter, sans-serif';
    ctx.fillText("GENERATING VISUALS", dw / 2, dh / 2);
    const pulse = (Math.sin(Date.now() / 400) + 1) / 2;
    ctx.globalAlpha = 0.15 * pulse;
    ctx.fillStyle = '#6366f1';
    ctx.fillRect(0, 0, dw, dh);
    ctx.restore();
};

export const drawSceneLayer = (
    ctx: CanvasRenderingContext2D,
    scene: Scene,
    img: HTMLImageElement,
    opacity: number,
    index: number,
    time: number,
    dw: number,
    dh: number,
    bassScale: number
) => {
    const { scale, tx } = calculateKenBurns(time, scene.time, index, dw);
    const finalScale = scale * bassScale;

    const ratio = Math.max(dw / img.width, dh / img.height);
    const scaledW = img.width * ratio * finalScale;
    const scaledH = img.height * ratio * finalScale;
    const x = (dw - scaledW) / 2 + tx;
    const y = (dh - scaledH) / 2;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, 0, 0, img.width, img.height, x, y, scaledW, scaledH);
    ctx.restore();
};

export const drawSpectrumLayer = (
    ctx: CanvasRenderingContext2D,
    frequencyData: Uint8Array | null,
    bufferLength: number,
    dw: number,
    dh: number
) => {
    if (!frequencyData) return;
    const barCount = 100;
    const step = Math.floor(bufferLength / barCount);
    const barWidth = dw / barCount;
    for (let i = 0; i < barCount; i++) {
        let value = 0;
        for (let j = 0; j < step; j++) value += frequencyData[i * step + j];
        value /= step;
        const barHeight = Math.pow(value / 255, 1.7) * (dh * 0.3);
        if (barHeight > 1) {
            const x = i * barWidth;
            const y = dh - barHeight;
            ctx.fillStyle = `rgba(255, 255, 255, 0.25)`;
            ctx.fillRect(x, y, barWidth - 1, barHeight);
            ctx.fillStyle = `rgba(255, 255, 255, 0.05)`;
            ctx.fillRect(x, dh, barWidth - 1, barHeight * 0.5);
        }
    }
};

export const drawLyricsLayer = (
    ctx: CanvasRenderingContext2D,
    lyrics: LyricLine[],
    activeLyricIdx: number,
    time: number,
    dw: number,
    dh: number,
    bassScale: number,
    getLayout: (id: string, text: string, maxWidth: number, ctx: CanvasRenderingContext2D) => string[]
) => {
    const centerY = dh / 2;
    const baseFontSize = Math.min(dw * 0.09, 64);
    const lineHeight = baseFontSize * 1.15;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = activeLyricIdx - 2; i <= activeLyricIdx + 2; i++) {
        if (i < 0 || i >= lyrics.length) continue;
        const line = lyrics[i];
        const offset = i - activeLyricIdx;
        const y = centerY + offset * lineHeight * 2.5;

        if (i === activeLyricIdx) {
            const scale = 1.0 + (bassScale - 1) * 0.15;
            ctx.save();
            ctx.translate(dw / 2, y);
            ctx.scale(scale, scale);
            ctx.shadowColor = 'rgba(255, 200, 50, 0.8)';
            ctx.shadowBlur = 40 * bassScale;
            const textGrad = ctx.createLinearGradient(0, -baseFontSize / 2, 0, baseFontSize / 2);
            textGrad.addColorStop(0, '#ffffff');
            textGrad.addColorStop(1, '#ffeb3b');
            ctx.fillStyle = textGrad;
            ctx.font = `900 ${baseFontSize}px Inter, system-ui, sans-serif`;
            const lines = getLayout(line.id || String(i), line.text, dw * 0.9, ctx);
            lines.forEach((l, idx) => {
                const lineOffset = (idx - (lines.length - 1) / 2) * lineHeight;
                ctx.fillText(l, 0, lineOffset);
                ctx.lineWidth = 2.5;
                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                ctx.strokeText(l, 0, lineOffset);
            });
            ctx.restore();
        } else {
            ctx.save();
            ctx.translate(dw / 2, y);
            const dist = Math.abs(offset);
            const opacity = Math.max(0, 0.45 - dist * 0.15);
            const blur = dist * 2.5;
            ctx.filter = `blur(${blur}px)`;
            ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
            ctx.font = `700 ${baseFontSize * 0.7}px Inter, system-ui, sans-serif`;
            const lines = getLayout(line.id || String(i), line.text, dw * 0.8, ctx);
            lines.forEach((l, idx) => {
                const lineOffset = (idx - (lines.length - 1) / 2) * (lineHeight * 0.7);
                ctx.fillText(l, 0, lineOffset);
            });
            ctx.restore();
        }
    }
    ctx.restore();
};

export const drawWatermarkLayer = (
    ctx: CanvasRenderingContext2D,
    text: string,
    time: number,
    dw: number,
    dh: number
) => {
    const wmInterval = 5;
    const wmCycle = time % (wmInterval * 2);
    const wmPosition = wmCycle < wmInterval ? 'left' : 'right';
    const fadeTime = 0.5;
    let wmOpacity = 1.0;
    if (wmCycle < fadeTime) wmOpacity = wmCycle / fadeTime;
    else if (wmCycle > wmInterval - fadeTime && wmCycle < wmInterval) wmOpacity = (wmInterval - wmCycle) / fadeTime;
    else if (wmCycle > wmInterval && wmCycle < wmInterval + fadeTime) wmOpacity = (wmCycle - wmInterval) / fadeTime;
    else if (wmCycle > (wmInterval * 2) - fadeTime) wmOpacity = (wmInterval * 2 - wmCycle) / fadeTime;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, wmOpacity * 0.8));
    const wmScale = 1.0 + Math.sin(time * 3) * 0.05;
    ctx.font = '900 24px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const wmW = ctx.measureText(text).width;
    const wmPadding = 20;
    const wmY = wmPosition === 'left' ? wmPadding + 52 : dh - wmPadding - 12;
    ctx.translate(wmPosition === 'left' ? wmPadding : dw - wmPadding, wmY);
    ctx.scale(wmScale, wmScale);
    ctx.textAlign = wmPosition === 'left' ? 'left' : 'right';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(text, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = 'rgba(255, 0, 80, 0.5)';
    ctx.fillText(text, -1, -1);
    ctx.fillStyle = 'rgba(0, 242, 234, 0.5)';
    ctx.fillText(text, 1, 1);
    ctx.restore();
    ctx.restore();
};
