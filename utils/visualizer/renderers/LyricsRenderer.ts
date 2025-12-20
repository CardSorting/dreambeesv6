import { LyricLine, ProjectConcept } from '../../../types';
import { createLinearGradient } from '../utils/RenderingUtils';

interface WrappedLine {
    text: string;
    width: number;
}

interface CachedTextLayout {
    width: number;
    lines: WrappedLine[];
    font: string;
}

export class LyricsRenderer {
    private textCache: Map<string, CachedTextLayout> = new Map();

    public clearCache() {
        this.textCache.clear();
    }

    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        dw: number,
        dh: number,
        t: number,
        lyrics: LyricLine[],
        bassScale: number,
        concept?: ProjectConcept | null
    ) {
        const lyrIdx = lyrics.findIndex((l, i, arr) => {
            const nx = arr[i + 1];
            return t >= l.time && (!nx || t < nx.time);
        });

        if (lyrIdx < 0) return;

        const centerY = dh / 2;
        const baseSize = Math.min(dw * 0.08, 72);
        const lineHeight = baseSize * 1.3;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const maxTextWidth = dw * 0.85;

        for (let i = lyrIdx - 2; i <= lyrIdx + 2; i++) {
            if (i < 0 || i >= lyrics.length) continue;

            const line = lyrics[i];
            const offset = i - lyrIdx;
            const isCurrent = i === lyrIdx;

            let y = centerY + (offset * lineHeight * 1.8);

            if (isCurrent) {
                const floatOffset = Math.sin(t * 3.0) * (baseSize * 0.05);
                y += floatOffset;
            }

            if (y < -100 || y > dh + 100) continue;

            ctx.save();
            ctx.translate(dw / 2, y);

            if (isCurrent) {
                const beatScale = 1.0 + Math.max(0, bassScale - 1.0) * 0.15;
                ctx.scale(beatScale, beatScale);

                const fontSize = baseSize;
                const font = `900 ${fontSize}px "Inter Tight", "Inter", sans-serif`;
                ctx.font = font;

                const wrapped = this.getWrappedText(ctx as CanvasRenderingContext2D, line.text, maxTextWidth, font);
                const totalHeight = wrapped.lines.length * lineHeight;
                const topY = -(totalHeight / 2) + (lineHeight / 2);

                // 1. Draw Background (Dark/Stroke)
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 10;
                ctx.shadowOffsetY = 4;

                ctx.lineWidth = 10;
                ctx.strokeStyle = 'rgba(0,0,0, 0.8)';
                ctx.lineJoin = 'round';

                wrapped.lines.forEach((wl, idx) => {
                    const ly = topY + (idx * lineHeight);
                    ctx.strokeText(wl.text, 0, ly);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                    ctx.fillText(wl.text, 0, ly);
                });

                // 2. Draw Active Highlight (Clipped)
                ctx.save();
                const nextLine = lyrics[i + 1];
                const lineDuration = nextLine ? nextLine.time - line.time : 5;
                const lineProgress = Math.min(1, Math.max(0, (t - line.time) / lineDuration));

                if (line.words && line.words.length > 0) {
                    const currentWordIdx = line.words.findIndex((w, wi, arr) => {
                        const nw = arr[wi + 1];
                        return t >= w.time && (!nw || t < nw.time);
                    });

                    if (currentWordIdx >= 0) {
                        const gradient = createLinearGradient(ctx, -maxTextWidth / 2, 0, maxTextWidth / 2, 0, concept, ['#FFF5C3', '#FDC830', '#F37335']);
                        ctx.fillStyle = gradient;

                        let currentTextIndex = 0;
                        wrapped.lines.forEach((wl, lIdx) => {
                            const ly = topY + (lIdx * lineHeight);
                            const lineWords = wl.text.split(/\s+/).filter(Boolean);
                            let xOffset = -ctx.measureText(wl.text).width / 2;

                            lineWords.forEach(word => {
                                const wordInfo = line.words?.find((w, wi) => wi >= currentTextIndex && w.text.toLowerCase().includes(word.toLowerCase()));
                                if (wordInfo) {
                                    const isPassed = t >= wordInfo.time;
                                    const isCurrentWord = currentWordIdx >= 0 && line.words?.[currentWordIdx] === wordInfo;

                                    if (isPassed) {
                                        ctx.save();
                                        if (isCurrentWord) {
                                            const wWidth = ctx.measureText(word).width;
                                            const nw = line.words?.[currentWordIdx + 1];
                                            const wDur = nw ? nw.time - wordInfo.time : 0.5;
                                            const wProg = Math.min(1, (t - wordInfo.time) / wDur);
                                            ctx.beginPath();
                                            ctx.rect(xOffset, ly - lineHeight / 2, wWidth * wProg, lineHeight);
                                            ctx.clip();
                                        }
                                        ctx.fillText(word, xOffset + ctx.measureText(word).width / 2, ly);
                                        ctx.restore();
                                    }
                                    currentTextIndex++;
                                }
                                xOffset += ctx.measureText(word + " ").width;
                            });
                        });
                    }
                } else {
                    ctx.beginPath();
                    ctx.rect(-maxTextWidth / 2, -dh, maxTextWidth * lineProgress, dh * 2);
                    ctx.clip();

                    const gradient = createLinearGradient(ctx, -maxTextWidth / 2, topY - lineHeight, maxTextWidth / 2, topY + totalHeight + lineHeight, concept);
                    ctx.fillStyle = gradient;

                    wrapped.lines.forEach((wl, idx) => {
                        const ly = topY + (idx * lineHeight);
                        ctx.fillText(wl.text, 0, ly);
                    });
                }
                ctx.restore();
            } else {
                const dist = Math.abs(offset);
                const opacity = Math.max(0, 0.4 - (dist * 0.15));
                if (opacity < 0.05) {
                    ctx.restore();
                    continue;
                }

                const fontSize = baseSize * 0.6;
                const font = `700 ${fontSize}px "Inter", sans-serif`;
                ctx.font = font;

                const smallLH = fontSize * 1.4;
                const wrapped = this.getWrappedText(ctx as CanvasRenderingContext2D, line.text, maxTextWidth * 0.9, font);
                const totalHeight = wrapped.lines.length * smallLH;
                const topY = -(totalHeight / 2) + (smallLH / 2);

                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;

                wrapped.lines.forEach((l, idx) => {
                    const ly = topY + (idx * smallLH);
                    ctx.fillText(l.text, 0, ly);
                });
            }
            ctx.restore();
        }
    }

    private getWrappedText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, font: string): CachedTextLayout {
        const key = `${text}-${maxWidth}-${font}`;
        if (this.textCache.has(key)) return this.textCache.get(key)!;

        const words = text.split(' ');
        const lines: WrappedLine[] = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine + " " + word;
            const metrics = ctx.measureText(testLine);
            if (metrics.width < maxWidth) {
                currentLine = testLine;
            } else {
                lines.push({ text: currentLine, width: ctx.measureText(currentLine).width });
                currentLine = word;
            }
        }
        lines.push({ text: currentLine, width: ctx.measureText(currentLine).width });

        const result = { width: maxWidth, lines, font };
        if (this.textCache.size > 100) this.textCache.clear();
        this.textCache.set(key, result);
        return result;
    }
}
