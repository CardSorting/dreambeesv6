export const smoothstep = (x: number) => {
    return x * x * (3 - 2 * x);
};

export const clamp = (val: number, min: number, max: number) => {
    return Math.max(min, Math.min(max, val));
};

export const lerp = (a: number, b: number, t: number) => {
    return a + (b - a) * t;
};
