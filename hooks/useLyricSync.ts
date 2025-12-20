import { useMemo } from 'react';
import { LyricLine } from '../types';

export const useLyricSync = (lyrics: LyricLine[], currentTime: number) => {
    const currentIndex = useMemo(() => {
        return lyrics.findIndex((l, i) => {
            const next = lyrics[i + 1];
            return currentTime >= l.time && (!next || currentTime < next.time);
        });
    }, [lyrics, currentTime]);

    return {
        currentLyric: lyrics[currentIndex] || null,
        prevLyric: lyrics[currentIndex - 1] || null,
        nextLyric: lyrics[currentIndex + 1] || null,
        currentIndex
    };
};
