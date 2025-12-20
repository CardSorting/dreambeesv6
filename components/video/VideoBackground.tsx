import React, { memo, useMemo } from 'react';
import { KaraokeVideo, Scene } from '../../types';
import { getVideoGradient } from '../../utils/videoUtils';
import { getCDNUrl } from '../../utils/cdnUtils';

interface VideoBackgroundProps {
    video: KaraokeVideo;
    currentScene: Scene | null;
}

const VideoBackground = memo(({ video, currentScene }: VideoBackgroundProps) => {
    const [color1, color2] = useMemo(() => getVideoGradient(video.id), [video.id]);

    return (
        <>
            <div
                className="absolute inset-0 transition-colors duration-1000"
                style={{
                    background: `radial-gradient(circle at 50% 50%, ${color1}22 0%, transparent 70%), 
                                 radial-gradient(circle at 0% 0%, ${color2}11 0%, transparent 50%)`,
                }}
            >
                {currentScene?.imageUrl && (
                    <div className="absolute inset-0 transition-opacity duration-1000">
                        <img
                            key={currentScene.id}
                            src={getCDNUrl(currentScene.imageUrl, { width: 800, quality: 80, format: 'auto' })}
                            alt={currentScene.description}
                            className="w-full h-full object-cover opacity-60 animate-ken-burns"
                        />
                        <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" />
                    </div>
                )}
            </div>

            <div className="absolute inset-0 opacity-20 mix-blend-overlay pointer-events-none">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-30" />
            </div>
        </>
    );
}, (prev, next) => {
    // Only re-render if video ID changes or the scene ID changes.
    // This ignores all other prop changes, preventing re-renders on every frame.
    return prev.video.id === next.video.id && prev.currentScene?.id === next.currentScene?.id;
});

export default VideoBackground;
