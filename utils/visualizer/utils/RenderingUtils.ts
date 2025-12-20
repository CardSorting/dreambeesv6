import { ProjectConcept } from '../../../types';

export const createLinearGradient = (
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    concept?: ProjectConcept | null,
    defaultColors: string[] = ['#FFEFBA', '#FFFFFF', '#FDC830', '#F37335', '#FDC830', '#FFF5C3']
) => {
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);

    if (concept?.palette && concept.palette.length >= 3) {
        const p = concept.palette;
        // Map palette to gradient stops
        p.forEach((color, i) => {
            gradient.addColorStop(i / (p.length - 1), color);
        });
    } else {
        defaultColors.forEach((color, i) => {
            gradient.addColorStop(i / (defaultColors.length - 1), color);
        });
    }

    return gradient;
};

export const darkenOverlay = (
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    width: number,
    height: number,
    opacity: number = 0.3
) => {
    ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
    ctx.fillRect(0, 0, width, height);
};
