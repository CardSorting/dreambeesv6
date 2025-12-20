import { ProjectConcept } from '../../../types';

/**
 * High-performance canvas drawing utilities to ensure consistent visuals and separation of concerns.
 */
export class CanvasUtils {
    /**
     * Standardized gradient creation with support for project concepts.
     */
    static createLinearGradient(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        concept?: ProjectConcept | null,
        defaultColors: string[] = ['#FFEFBA', '#FFFFFF', '#FDC830', '#F37335', '#FDC830', '#FFF5C3']
    ) {
        const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
        const palette = concept?.palette && concept.palette.length >= 3 ? concept.palette : defaultColors;

        palette.forEach((color, i) => {
            gradient.addColorStop(i / (palette.length - 1), color);
        });

        return gradient;
    }

    /**
     * Renders text with a robust double-stroke for maximum readability on any background.
     */
    static drawStrokedText(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        text: string,
        x: number,
        y: number,
        fontSize: number,
        fillColor: string,
        strokeColor: string = 'rgba(0, 0, 0, 0.85)',
        strokeWidthScale: number = 0.15
    ) {
        const originalFill = ctx.fillStyle;
        const originalStroke = ctx.strokeStyle;
        const originalLineWidth = ctx.lineWidth;
        const originalLineJoin = ctx.lineJoin;

        ctx.lineWidth = fontSize * strokeWidthScale;
        ctx.strokeStyle = strokeColor;
        ctx.lineJoin = 'round';
        ctx.strokeText(text, x, y);

        ctx.fillStyle = fillColor;
        ctx.fillText(text, x, y);

        // Restore context state
        ctx.fillStyle = originalFill;
        ctx.strokeStyle = originalStroke;
        ctx.lineWidth = originalLineWidth;
        ctx.lineJoin = originalLineJoin;
    }

    /**
     * Helper to create an offscreen canvas in both main thread and worker environments.
     */
    static createOffscreenCanvas(width: number, height: number): OffscreenCanvas | HTMLCanvasElement {
        if (typeof OffscreenCanvas !== 'undefined') {
            return new OffscreenCanvas(width, height);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }
}
