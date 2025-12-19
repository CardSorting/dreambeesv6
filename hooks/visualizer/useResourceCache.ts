import { useRef, useEffect, useCallback } from 'react';
import { Scene } from '../../types';
import { wrapText } from '../../utils/visualizer/rendering';

const MAX_IMAGE_CACHE = 15;

export const useResourceCache = (scenes: Scene[], width: number) => {
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const lyricCacheRef = useRef<Map<string, string[]>>(new Map());

    // Preload Images
    useEffect(() => {
        scenes.forEach(scene => {
            if (scene.imageUrl && !imageCacheRef.current.has(scene.imageUrl)) {
                if (imageCacheRef.current.size >= MAX_IMAGE_CACHE) {
                    const firstKey = imageCacheRef.current.keys().next().value;
                    if (firstKey) imageCacheRef.current.delete(firstKey);
                }

                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => {
                    if ('createImageBitmap' in window) {
                        createImageBitmap(img).then(bitmap => {
                            window.dispatchEvent(new CustomEvent('visualizer-image-loaded', {
                                detail: { url: scene.imageUrl!, bitmap }
                            }));
                        });
                    }
                };
                img.onerror = () => {
                    console.error(`Failed to load image: ${scene.imageUrl}`);
                };
                img.src = scene.imageUrl;
                imageCacheRef.current.set(scene.imageUrl, img);
            }
        });
    }, [scenes]);

    // Clear lyric cache on width change
    useEffect(() => {
        lyricCacheRef.current.clear();
    }, [width]);

    const getImage = useCallback((url: string) => {
        const img = imageCacheRef.current.get(url);
        if (!img || !img.complete || img.naturalWidth === 0) return null;
        return img;
    }, []);

    const getLayout = useCallback((id: string, text: string, maxWidth: number, ctx: CanvasRenderingContext2D) => {
        if (lyricCacheRef.current.has(id)) return lyricCacheRef.current.get(id)!;
        const lines = wrapText(ctx, text, maxWidth);
        lyricCacheRef.current.set(id, lines);
        return lines;
    }, []);

    return { getImage, getLayout };
};
