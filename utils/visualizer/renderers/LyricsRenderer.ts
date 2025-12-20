import { LyricLine, ProjectConcept } from '../../../types';
import { CanvasUtils } from '../utils/CanvasUtils';
import { LayoutEngine, CachedTextLayout } from '../services/LayoutEngine';
import { BitmapCacheService, BitmapCacheEntry } from '../services/BitmapCacheService';

export class LyricsRenderer {
    private layoutEngine: LayoutEngine;
    private bitmapCache: BitmapCacheService;

    constructor() {
        this.layoutEngine = new LayoutEngine();
        this.bitmapCache = new BitmapCacheService(50);
    }

    public clearCache() {
        this.layoutEngine.clearCache();
        this.bitmapCache.clear();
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
        const maxTextWidth = dw * 0.9;

        for (let i = lyrIdx - 1; i <= lyrIdx + 1; i++) {
            if (i < 0 || i >= lyrics.length) continue;

            const line = lyrics[i];
            const offset = i - lyrIdx;
            const isCurrent = i === lyrIdx;

            let y = centerY + (offset * lineHeight * 1.6);

            if (isCurrent) {
                // Check for Instrumental Tag
                if (line.text.toLowerCase().includes('instrumental')) {
                    const floatOffset = Math.sin(t * 2.0) * (baseSize * 0.1);
                    const iconY = centerY + floatOffset;

                    // Draw Music Note Emoji as a simple graphical representation
                    ctx.save();
                    ctx.translate(dw / 2, iconY);
                    const beatScale = 1.0 + Math.max(0, bassScale - 1.0) * 0.15;
                    ctx.scale(beatScale, beatScale);

                    ctx.font = `${baseSize * 2}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    // Glow
                    ctx.shadowColor = 'rgba(79, 70, 229, 0.6)'; // Indigo-ish glow
                    ctx.shadowBlur = 30;
                    ctx.fillText('🎵', 0, 0);

                    // Optional: "Instrumental" label below
                    ctx.font = `700 ${baseSize * 0.3}px "Inter", sans-serif`;
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                    ctx.shadowBlur = 0;
                    ctx.fillText('INSTRUMENTAL', 0, baseSize * 1.5);

                    ctx.restore();

                    // Skip standard text rendering for this line
                    continue;
                }

                const floatOffset = Math.sin(t * 2.0) * (baseSize * 0.05);
                y += floatOffset;

                // Continue with standard text logic...
                const beatScale = 1.0 + Math.max(0, bassScale - 1.0) * 0.1;
                ctx.scale(beatScale, beatScale);

                const fontSize = baseSize;
                const font = `900 ${fontSize}px "Inter Tight", "Inter", sans-serif`;
                const cacheKey = `cur-${line.text}-${maxTextWidth}-${font}`;

                let cacheEntry = this.bitmapCache.get(cacheKey) as BitmapCacheEntry<CachedTextLayout> | undefined;

                if (!cacheEntry) {
                    const layout = this.layoutEngine.getLayout(ctx as CanvasRenderingContext2D, line, maxTextWidth, font);
                    const width = Math.ceil(maxTextWidth);
                    const height = Math.ceil(layout.lines.length * lineHeight);

                    cacheEntry = this.bitmapCache.createEntry(
                        cacheKey,
                        width,
                        height,
                        layout,
                        (tempCtx, state) => {
                            tempCtx.font = font;
                            tempCtx.textAlign = 'center';
                            tempCtx.textBaseline = 'middle';

                            const isStroke = true;
                            const color = state === 'base' ? 'rgba(255, 255, 255, 0.25)' : '#FDC830';

                            if (state === 'active') {
                                tempCtx.shadowColor = 'rgba(253, 200, 48, 0.4)';
                                tempCtx.shadowBlur = 10;
                            }

                            layout.lines.forEach((wl, idx) => {
                                const ly = (idx * lineHeight) + (lineHeight / 2);
                                CanvasUtils.drawStrokedText(tempCtx, wl.text, width / 2, ly, fontSize, color);
                            });
                        },
                        true
                    );
                }

                const { baseCanvas, activeCanvas, width, height } = cacheEntry;
                const drawX = -width / 2;
                const drawY = -height / 2;

                // --- 1. Draw Base layer ---
                ctx.drawImage(baseCanvas, drawX, drawY);

                // --- 2. Draw Active layer (Clipped) ---
                const nextLine = lyrics[i + 1];
                const lineEndTime = nextLine ? nextLine.time : (line.words?.length ? line.words[line.words.length - 1].time + 1 : line.time + 5);

                if (line.words?.length && activeCanvas) {
                    cacheEntry.layout.lines.forEach((wl, lIdx) => {
                        const ly = (lIdx * lineHeight) - (height / 2) + (lineHeight / 2);
                        const lineStartX = -wl.width / 2;

                        let revealedWidth = 0;
                        let foundActiveWord = false;

                        for (let wIdx = 0; wIdx < wl.words.length; wIdx++) {
                            const w = wl.words[wIdx];
                            const nextW = wl.words[wIdx + 1] || (cacheEntry!.layout.lines[lIdx + 1]?.words[0]) || { startTime: lineEndTime };
                            const wordDur = Math.max(0.1, nextW.startTime - w.startTime);
                            const wordProg = Math.min(1, Math.max(0, (t - w.startTime) / wordDur));

                            if (wordProg > 0 && wordProg < 1) {
                                revealedWidth = w.x + w.width * wordProg;
                                foundActiveWord = true;
                                break;
                            } else if (wordProg >= 1) {
                                revealedWidth = w.x + w.width;
                            } else {
                                break;
                            }
                        }

                        if (revealedWidth > 0) {
                            const sourceX = (width - wl.width) / 2;
                            const sourceY = lIdx * lineHeight;

                            ctx.drawImage(
                                activeCanvas,
                                sourceX, sourceY, revealedWidth, lineHeight,
                                lineStartX, ly - lineHeight / 2, revealedWidth, lineHeight
                            );

                            if (foundActiveWord) {
                                const edgeX = lineStartX + revealedWidth;
                                ctx.strokeStyle = '#FFFFFF';
                                ctx.lineWidth = 2;
                                ctx.beginPath();
                                ctx.moveTo(edgeX, ly - lineHeight / 3);
                                ctx.lineTo(edgeX, ly + lineHeight / 3);
                                ctx.stroke();
                            }
                        }
                    });
                } else if (activeCanvas) {
                    // Fallback Reveal
                    const lineProgress = Math.min(1, Math.max(0, (t - line.time) / (lineEndTime - line.time)));
                    if (lineProgress > 0) {
                        ctx.drawImage(activeCanvas, 0, 0, width * lineProgress, height, drawX, drawY, width * lineProgress, height);
                    }
                }

                // --- 3. Indicator ---
                if (nextLine && nextLine.time - t < 3.0 && nextLine.time - t > 0) {
                    const waitProg = (nextLine.time - t) / 3.0;
                    const indicatorAlpha = (1 - waitProg) * 0.5;
                    ctx.fillStyle = `rgba(255, 255, 255, ${indicatorAlpha})`;
                    const w = 60 * (1 - waitProg);
                    ctx.fillRect(-w / 2, height / 2 + 10, w, 4);
                }

            } else {
                // Future/Past lines
                const dist = Math.abs(offset);
                const opacity = Math.max(0, 0.4 - (dist * 0.2));
                if (opacity < 0.05) {
                    ctx.restore();
                    continue;
                }

                const fontSize = baseSize * 0.6;
                const font = `700 ${fontSize}px "Inter", sans-serif`;
                const cacheKey = `off-${line.text}-${maxTextWidth * 0.8}-${font}`;

                let cacheEntry = this.bitmapCache.get(cacheKey) as BitmapCacheEntry<CachedTextLayout> | undefined;

                if (!cacheEntry) {
                    const layout = this.layoutEngine.getLayout(ctx as CanvasRenderingContext2D, line, maxTextWidth * 0.8, font);
                    const width = Math.ceil(maxTextWidth * 0.8);
                    const height = Math.ceil(layout.lines.length * (fontSize * 1.4));

                    cacheEntry = this.bitmapCache.createEntry(
                        cacheKey,
                        width,
                        height,
                        layout,
                        (tempCtx) => {
                            tempCtx.font = font;
                            tempCtx.textAlign = 'center';
                            tempCtx.textBaseline = 'middle';
                            layout.lines.forEach((wl, idx) => {
                                const ly = (idx * (fontSize * 1.4)) + ((fontSize * 1.4) / 2);
                                CanvasUtils.drawStrokedText(tempCtx, wl.text, width / 2, ly, fontSize, 'white');
                            });
                        }
                    );
                }

                ctx.globalAlpha = opacity;
                ctx.drawImage(cacheEntry.baseCanvas, -cacheEntry.width / 2, -cacheEntry.height / 2);
                ctx.globalAlpha = 1.0;
            }
            ctx.restore();
        }
    }
}
