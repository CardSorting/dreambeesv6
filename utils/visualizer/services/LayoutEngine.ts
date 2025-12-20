import { LyricLine } from '../../../types';

export interface WordLayout {
    text: string;
    width: number;
    x: number;
    startTime: number;
}

export interface WrappedLine {
    text: string;
    width: number;
    words: WordLayout[];
}

export interface CachedTextLayout {
    width: number;
    lines: WrappedLine[];
    font: string;
}

/**
 * Service responsible for text wrapping, word positioning, and layout caching.
 */
export class LayoutEngine {
    private textCache: Map<string, CachedTextLayout> = new Map();
    private readonly MAX_CACHE_SIZE = 100;

    public clearCache() {
        this.textCache.clear();
    }

    /**
     * Calculates the layout for a given lyric line, including word positioning and line wrapping.
     */
    public getLayout(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        line: LyricLine,
        maxWidth: number,
        font: string
    ): CachedTextLayout {
        const key = `${line.text}-${maxWidth}-${font}`;
        if (this.textCache.has(key)) {
            return this.textCache.get(key)!;
        }

        const originalFont = ctx.font;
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

            const lineText = currentLineWords.filter(w => !w.isGap).map(w => w.text).join(' ');
            const lineLayout: WordLayout[] = [];
            let xOffset = 0;

            currentLineWords.forEach((wordItem) => {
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

            const finalWidth = xOffset > 0 ? xOffset - spaceWidth : 0;

            lines.push({
                text: lineText,
                width: finalWidth,
                words: lineLayout
            });

            currentLineWords = [];
            currentLineWidth = 0;
        };

        sourceWords.forEach((wordItem) => {
            const wordWidth = wordItem.text ? ctx.measureText(wordItem.text).width : 0;

            if (!wordItem.isGap && currentLineWidth + wordWidth > maxWidth && currentLineWords.length > 0) {
                commitLine();
            }

            currentLineWords.push({
                text: wordItem.text,
                width: wordWidth,
                time: wordItem.time!,
                isGap: wordItem.isGap
            });

            if (!wordItem.isGap) {
                currentLineWidth += wordWidth + spaceWidth;
            }
        });

        commitLine();

        const result = { width: maxWidth, lines, font };

        // Cache management
        if (this.textCache.size >= this.MAX_CACHE_SIZE) {
            this.textCache.clear(); // Simple purge for now
        }
        this.textCache.set(key, result);

        // Restore state
        ctx.font = originalFont;

        return result;
    }
}
