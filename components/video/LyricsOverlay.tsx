import React, { memo } from 'react';
import { LyricLine } from '../../types';

interface LyricsOverlayProps {
    currentLyric: LyricLine | null;
    prevLyric: LyricLine | null;
    nextLyric: LyricLine | null;
}

const LyricsOverlay = memo(({ currentLyric, prevLyric, nextLyric }: LyricsOverlayProps) => {
    return (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="text-center px-12 space-y-8 max-w-xl">
                {prevLyric && (
                    <p className="text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 blur-[2px]">
                        {prevLyric.text}
                    </p>
                )}

                <div className="relative py-4">
                    {currentLyric && (
                        <p className="text-white text-4xl md:text-5xl font-black tracking-tighter leading-tight animate-fade-in drop-shadow-[0_0_30px_rgba(255,255,255,0.3)]">
                            {currentLyric.text.toUpperCase()}
                        </p>
                    )}
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-white/20 rounded-full" />
                </div>

                {nextLyric && (
                    <p className="text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 blur-[1px]">
                        {nextLyric.text}
                    </p>
                )}
            </div>
        </div>
    );
}, (prev, next) => {
    // Only re-render if the lyrics text actually changes.
    return (
        prev.currentLyric?.text === next.currentLyric?.text &&
        prev.prevLyric?.text === next.prevLyric?.text &&
        prev.nextLyric?.text === next.nextLyric?.text
    );
});

export default LyricsOverlay;
