import { useState, useRef, useEffect } from 'react';
import { KaraokeVideo } from '../types';

export const useVideoPlayback = (
    video: KaraokeVideo,
    isActive: boolean,
    audioRef: React.RefObject<HTMLAudioElement>
) => {
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(video.duration || 0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isStalled, setIsStalled] = useState(false);

    // Handle play/pause based on active state
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const attemptPlay = async () => {
            try {
                setError(null);
                await audio.play();
                setIsPlaying(true);
            } catch (err: any) {
                console.warn("Autoplay prevented:", err);
                setIsPlaying(false);
                if (err.name === 'NotAllowedError') {
                    setError('Tap to play');
                } else {
                    setError('Playback failed');
                }
            }
        };

        if (isActive) {
            attemptPlay();
        } else {
            audio.pause();
            setIsPlaying(false);
            setError(null);
        }
    }, [isActive, video.id]);

    // Handle audio events
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleTimeUpdate = () => {
            setCurrentTime(audio.currentTime);
            if (isStalled) setIsStalled(false);
        };

        const handleDurationChange = () => {
            setDuration(audio.duration);
        };

        const handleEnded = () => {
            setIsPlaying(false);
            audio.currentTime = 0;
            if (isActive) {
                audio.play().catch(() => { });
            }
        };

        const handleWaiting = () => setIsStalled(true);
        const handlePlaying = () => {
            setIsStalled(false);
            setIsPlaying(true);
        };
        const handlePause = () => setIsPlaying(false);
        const handleError = () => {
            setIsPlaying(false);
            setError('Error loading audio');
        };

        audio.addEventListener('timeupdate', handleTimeUpdate);
        audio.addEventListener('durationchange', handleDurationChange);
        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('waiting', handleWaiting);
        audio.addEventListener('playing', handlePlaying);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('error', handleError);

        // Set initial state if audio is already loaded
        if (audio.readyState >= 1) {
            setDuration(audio.duration);
        }

        return () => {
            audio.removeEventListener('timeupdate', handleTimeUpdate);
            audio.removeEventListener('durationchange', handleDurationChange);
            audio.removeEventListener('ended', handleEnded);
            audio.removeEventListener('waiting', handleWaiting);
            audio.removeEventListener('playing', handlePlaying);
            audio.removeEventListener('pause', handlePause);
            audio.removeEventListener('error', handleError);
        };
    }, [isActive]); // Re-bind if active state changes significantly (though refs are stable)

    // Reset when video changes
    useEffect(() => {
        setCurrentTime(0);
        setError(null);
        setIsStalled(false);

        const audio = audioRef.current;
        if (audio) {
            audio.currentTime = 0;
            audio.load(); // Force reload for new source
        }
    }, [video.id]);

    const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

    return {
        currentTime,
        duration,
        progress,
        isPlaying,
        error,
        isStalled,
        play: () => audioRef.current?.play().catch(console.error),
        pause: () => audioRef.current?.pause()
    };
};
