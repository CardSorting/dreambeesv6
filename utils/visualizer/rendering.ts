export const smoothstep = (min: number, max: number, value: number) => {
    const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
    return x * x * (3 - 2 * x);
};

export const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const words = text.split(" ");
    const lines = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const width = ctx.measureText(currentLine + " " + word).width;
        if (width < maxWidth) {
            currentLine += " " + word;
        } else {
            lines.push(currentLine);
            currentLine = word;
        }
    }
    lines.push(currentLine);
    return lines;
};

export const calculateKenBurns = (
    time: number,
    sceneTime: number,
    index: number,
    w: number,
    zoomFactor: number = 0.15,
    duration: number = 20
) => {
    const timeOffset = time - sceneTime;
    const progress = (timeOffset % duration) / duration;

    let scale = 1.0;
    let tx = 0;

    // Alternate directions based on scene index
    if (index % 2 === 0) {
        scale = 1.0 + (progress * zoomFactor);
        tx = -(progress * (w * 0.05));
    } else {
        scale = (1.0 + zoomFactor) - (progress * zoomFactor);
        tx = -((1 - progress) * (w * 0.05));
    }

    return { scale, tx };
};
