import { LyricLine, ProjectConcept } from '../../../types';
import { createLinearGradient } from '../utils/RenderingUtils';

interface WordLayout {
    text: string;
    width: number;
    x: number;
    startTime: number;
}

interface WrappedLine {
    text: string;
    width: number;
    words: WordLayout[];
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
        if (!lyrics || lyrics.length === 0) return;

        const lyrIdx = lyrics.findIndex((l, i, arr) => {
            const nx = arr[i + 1];
            return t >= l.time && (!nx || t < nx.time);
        });

        if (lyrIdx < 0) return;

        const centerY = dh * 0.75; // Lower for better visibility with background
        const baseSize = Math.min(dw * 0.08, 64);
        const lineHeight = baseSize * 1.3;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const maxTextWidth = dw * 0.9;

        for (let i = lyrIdx - 1; i <= lyrIdx + 1; i++) {
            if (i < 0 || i >= lyrics.length) continue;

            const line = lyrics[i];
            const offset = i - lyrIdx;
            const isCurrent = i === lyrIdx;

            let y = centerY + (offset * lineHeight * 1.6);

            if (isCurrent) {
                const floatOffset = Math.sin(t * 2.0) * (baseSize * 0.05);
                y += floatOffset;
            }

            if (y < -100 || y > dh + 100) continue;

            ctx.save();
            ctx.translate(dw / 2, y);

            if (isCurrent) {
                const beatScale = 1.0 + Math.max(0, bassScale - 1.0) * 0.12;
                ctx.scale(beatScale, beatScale);

                const fontSize = baseSize;
                const font = `900 ${fontSize}px "Inter Tight", "Inter", sans-serif`;
                ctx.font = font;

                const layout = this.getLayout(ctx as CanvasRenderingContext2D, line, maxTextWidth, font);
                const totalHeight = layout.lines.length * lineHeight;
                const topY = -(totalHeight / 2) + (lineHeight / 2);

                // --- 1. Render Base Layer (Inactive State) ---
                const bassIntensity = Math.max(0, bassScale - 1.0);
                ctx.shadowColor = 'rgba(0,0,0,0.8)';
                ctx.shadowBlur = 15 + bassIntensity * 20;
                ctx.shadowOffsetY = 8 + bassIntensity * 10;

                // Multi-stroke technique for maximum readability
                // Outer thick stroke
                ctx.lineWidth = fontSize * 0.2;
                ctx.strokeStyle = 'rgba(0,0,0, 0.95)';
                ctx.lineJoin = 'round';
                layout.lines.forEach((wl, idx) => {
                    const ly = topY + (idx * lineHeight);
                    ctx.strokeText(wl.text, 0, ly);
                });

                // Inner thinner halo
                ctx.lineWidth = fontSize * 0.08;
                ctx.strokeStyle = 'rgba(40, 40, 40, 0.8)';
                layout.lines.forEach((wl, idx) => {
                    const ly = topY + (idx * lineHeight);
                    ctx.strokeText(wl.text, 0, ly);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
                    ctx.fillText(wl.text, 0, ly);
                });

                // --- 2. Render Active "Lit Up" Layer (Clipped) ---
                const nextLine = lyrics[i + 1];
                const lineEndTime = nextLine ? nextLine.time : (line.words ? line.words[line.words.length - 1].time + 1 : line.time + 5);
                const lineDuration = lineEndTime - line.time;

                ctx.save();

                // Set highlight style
                const highlightGradient = createLinearGradient(ctx, -maxTextWidth / 2, 0, maxTextWidth / 2, 0, concept, ['#FFF5C3', '#FDC830', '#F37335']);
                ctx.fillStyle = highlightGradient;
                ctx.shadowColor = 'rgba(253, 200, 48, 0.6)';
                ctx.shadowBlur = 20;

                if (line.words && line.words.length > 0) {
                    // WORD-LEVEL SWEEP
                    layout.lines.forEach((wl, lIdx) => {
                        const ly = topY + (lIdx * lineHeight);
                        const lineStartX = -wl.width / 2;

                        wl.words.forEach((w, wIdx) => {
                            const wordStartTime = w.startTime;
                            const nextWord = wl.words[wIdx + 1] || (layout.lines[lIdx + 1]?.words[0]) || { startTime: lineEndTime };
                            const wordDuration = Math.max(0.1, nextWord.startTime - wordStartTime);
                            const wordProgress = Math.min(1, Math.max(0, (t - wordStartTime) / wordDuration));

                            if (wordProgress > 0) {
                                ctx.save();

                                // Word pop animation
                                if (wordProgress < 0.5) {
                                    const popScale = 1.0 + Math.sin(wordProgress * Math.PI) * 0.1;
                                    ctx.translate(lineStartX + w.x + w.width / 2, ly);
                                    ctx.scale(popScale, popScale);
                                    ctx.translate(-(lineStartX + w.x + w.width / 2), -ly);
                                }

                                // Continuous clipping for the word
                                ctx.beginPath();
                                ctx.rect(lineStartX + w.x, ly - lineHeight, w.width * wordProgress, lineHeight * 2);
                                ctx.clip();

                                ctx.fillText(w.text, lineStartX + w.x + w.width / 2, ly);

                                // Leading Wipe Glow
                                if (wordProgress < 1.0) {
                                    ctx.save();
                                    const glowX = lineStartX + w.x + w.width * wordProgress;
                                    const glowGrad = ctx.createLinearGradient(glowX - 10, 0, glowX + 10, 0);
                                    glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
                                    glowGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
                                    glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
                                    ctx.fillStyle = glowGrad;
                                    ctx.fillRect(glowX - 10, ly - lineHeight / 2, 20, lineHeight);
                                    ctx.restore();
                                }

                                ctx.restore();
                            }

                            if (t > wordStartTime + wordDuration) {
                                // Already passed word - draw fully
                                ctx.fillText(w.text, lineStartX + w.x + w.width / 2, ly);
                            }
                        });
                    });
                } else {
                    // LINE-LEVEL FALLBACK SWEEP
                    const lineProgress = Math.min(1, Math.max(0, (t - line.time) / lineDuration));

                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(-maxTextWidth / 2, -totalHeight, maxTextWidth * lineProgress, totalHeight * 2);
                    ctx.clip();

                    layout.lines.forEach((wl, idx) => {
                        const ly = topY + (idx * lineHeight);
                        ctx.fillText(wl.text, 0, ly);
                    });

                    // Leading Wipe Glow for line fallback
                    const glowX = -maxTextWidth / 2 + maxTextWidth * lineProgress;
                    const glowGrad = ctx.createLinearGradient(glowX - 30, 0, glowX + 30, 0);
                    glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
                    glowGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
                    glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
                    ctx.fillStyle = glowGrad;
                    ctx.globalCompositeOperation = 'screen';
                    ctx.fillRect(glowX - 30, -totalHeight / 2, 60, totalHeight);

                    ctx.restore();
                }
                ctx.restore();

                // --- 3. Render "Next-Line" Indicator ---
                if (nextLine && nextLine.time - t < 3.0 && nextLine.time - t > 0) {
                    const waitProg = 1.0 - (nextLine.time - t) / 3.0;
                    const indicatorY = topY + (layout.lines.length * lineHeight);
                    ctx.save();
                    ctx.translate(0, indicatorY + 20);
                    const dotCount = 3;
                    for (let d = 0; d < dotCount; d++) {
                        const dotAlpha = Math.max(0, Math.min(1, Math.sin(t * 5 - d * 0.5) * 0.5 + 0.5)) * (1 - waitProg);
                        ctx.fillStyle = `rgba(255, 255, 255, ${dotAlpha * 0.6})`;
                        ctx.beginPath();
                        ctx.arc((d - 1) * 20, 0, 4, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                }

            } else {
                // Future/Past lines
                const dist = Math.abs(offset);
                const opacity = Math.max(0, 0.3 - (dist * 0.15));
                if (opacity < 0.05) {
                    ctx.restore();
                    continue;
                }

                const fontSize = baseSize * 0.6;
                const font = `700 ${fontSize}px "Inter", sans-serif`;
                ctx.font = font;

                const layout = this.getLayout(ctx as CanvasRenderingContext2D, line, maxTextWidth * 0.8, font);
                const smallLH = fontSize * 1.4;
                const totalHeight = layout.lines.length * smallLH;
                const topY = -(totalHeight / 2) + (smallLH / 2);

                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;

                layout.lines.forEach((l, idx) => {
                    const ly = topY + (idx * smallLH);
                    ctx.fillText(l.text, 0, ly);
                });
            }
            ctx.restore();
        }
    }

    private getLayout(ctx: CanvasRenderingContext2D, line: LyricLine, maxWidth: number, font: string): CachedTextLayout {
        const key = `${line.text}-${maxWidth}-${font}`;
        if (this.textCache.has(key)) return this.textCache.get(key)!;

        ctx.font = font;
        ctx.font = font;

        // Use structured words if available, otherwise fallback to splitting text
        const sourceWords = (line.words && line.words.length > 0)
            ? line.words.map(w => ({ text: w.text, time: w.time, isGap: !w.text }))
            : line.text.split(/\s+/).map(t => ({ text: t, time: line.time, isGap: false }));

        const lines: WrappedLine[] = [];
        let currentLineWords: { text: string, width: number, time: number, isGap: boolean }[] = [];
        let currentLineWidth = 0;

        const spaceWidth = ctx.measureText(' ').width;

        const commitLine = () => {
            if (currentLineWords.length === 0) return;

            // Filter out gaps for the text representation to avoid double spaces or weird processing
            const lineText = currentLineWords.filter(w => !w.isGap).map(w => w.text).join(' ');

            const lineLayout: WordLayout[] = [];
            let xOffset = 0;

            currentLineWords.forEach((wordItem) => {
                // Gaps have 0 width and don't advance xOffset (unless we want them to?)
                // Actually they technically have 0 width, so it doesn't matter.
                // But we don't want to add spaceWidth for them.

                lineLayout.push({
                    text: wordItem.text,
                    width: wordItem.width,
                    x: xOffset,
                    startTime: wordItem.time
                });

                if (!wordItem.isGap) {
                    xOffset += wordItem.width + spaceWidth;
                }
            });

            // Adjust width to remove trailing space from calculation
            const finalWidth = xOffset > 0 ? xOffset - spaceWidth : 0;

            lines.push({
                text: lineText,
                width: finalWidth, // centered based on this
                words: lineLayout
            });

            currentLineWords = [];
            currentLineWidth = 0;
        };

        sourceWords.forEach((wordItem) => {
            const wordWidth = wordItem.text ? ctx.measureText(wordItem.text).width : 0;

            // Should we wrap on a gap? No.
            // Only wrap if it's a real word and we exceed width
            if (!wordItem.isGap && currentLineWidth + wordWidth > maxWidth && currentLineWords.length > 0) {
                commitLine();
            }

            currentLineWords.push({
                text: wordItem.text,
                width: wordWidth,
                time: wordItem.time!, // valid now
                isGap: wordItem.isGap
            });

            if (!wordItem.isGap) {
                currentLineWidth += wordWidth + spaceWidth;
            }
        });
        commitLine();
        commitLine();

        const result = { width: maxWidth, lines, font };
        if (this.textCache.size > 100) this.textCache.clear();
        this.textCache.set(key, result);
        return result;
    }
}
