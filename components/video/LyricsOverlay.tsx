import React, { memo } from 'react';
import { Music } from 'lucide-react';
import { LyricLine } from '../../types';

interface LyricsOverlayProps {
    currentLyric: LyricLine | null;
    prevLyric: LyricLine | null;
    nextLyric: LyricLine | null;
}

const LyricsOverlay = memo(({ currentLyric, prevLyric, nextLyric }: LyricsOverlayProps) => {
    const isInstrumental = (text: string | undefined) => text?.toLowerCase().includes('instrumental');

    // Helper to render line content safely
    const renderLine = (line: LyricLine | null, type: 'prev' | 'current' | 'next') => {
        if (!line) return null;

        if (isInstrumental(line.text)) {
            if (type === 'current') {
                return (
                    <div className="flex flex-col items-center gap-3 animate-fade-in">
                        <div className="w-16 h-16 rounded-full bg-indigo-500/10 flex items-center justify-center mb-2">
                            <Music className="w-8 h-8 text-indigo-400 animate-pulse" />
                        </div>
                        <span className="text-indigo-300/80 text-[10px] font-black tracking-[0.4em] uppercase">Instrumental</span>
                    </div>
                );
            }
            // For prev/next, we prefer to hide instrumental tags to reduce clutter
            return <span className="text-white/5 text-2xl">•</span>;
        }

        // Standard Text Rendering
        if (type === 'current') {
            return (
                <p className="text-white text-4xl md:text-5xl font-black tracking-tighter leading-tight animate-fade-in drop-shadow-[0_0_30px_rgba(255,255,255,0.3)]">
                    {line.text.toUpperCase()}
                </p>
            );
        }

        return (
            <p className={`text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 ${type === 'next' ? 'blur-[1px]' : 'blur-[2px]'}`}>
                {line.text}
            </p>
        );
    };

    return (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="text-center px-12 space-y-8 max-w-xl flex flex-col items-center">
                {renderLine(prevLyric, 'prev')}

                <div className="relative py-4 min-h-[120px] flex items-center justify-center">
                    {renderLine(currentLyric, 'current')}
                    {currentLyric && !isInstrumental(currentLyric.text) && (
                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-white/20 rounded-full" />
                    )}
                </div>

                {renderLine(nextLyric, 'next')}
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
