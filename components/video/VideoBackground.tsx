import React, { memo, useMemo } from 'react';
import { KaraokeVideo } from '../../types';
import { useSceneSync } from '../../hooks/useSceneSync';
import { getVideoGradient } from '../../utils/videoUtils';

interface VideoBackgroundProps {
    video: KaraokeVideo;
    currentTime: number;
}

const VideoBackground = memo(({ video, currentTime }: VideoBackgroundProps) => {
    const currentScene = useSceneSync(video.scenes || [], currentTime);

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
                            src={currentScene.imageUrl}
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
    // Only re-render if video ID changes or scene/current time logic needs update.
    // Since useSceneSync depends on currentTime, we pass it through.
    // However, we want to allow re-renders for smooth updates if necessary, 
    // but the expensive part is the DOM. React.memo is okay here.
    return prev.video.id === next.video.id && Math.abs(prev.currentTime - next.currentTime) < 0.1;
});

export default VideoBackground;
