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

    // Initial load handling
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        // Reset state for new video
        setCurrentTime(0);
        setError(null);
        setIsStalled(false);
        // Validating duration
        if (Number.isFinite(audio.duration)) {
            setDuration(audio.duration);
        }

        // We do NOT call audio.load() here automatically if the src is controlled by React
        // React updates the src attribute, which triggers a load.
    }, [video.id]);


    // Handle Play/Pause based on Active State
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isActive) {
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.catch((err) => {
                    console.warn(`Autoplay prevented for ${video.id}:`, err);
                    setIsPlaying(false);
                    if (err.name === 'NotAllowedError') {
                        setError('Tap to play');
                    }
                });
            }
        } else {
            audio.pause();
            setIsPlaying(false);
        }
    }, [isActive, video.id]);


    // Event Listeners - Bind once per audio element reference
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleTimeUpdate = () => {
            // Optimization: only update state if difference is significant to reduce renders?
            // For lyrics, we kind of need frequent updates.
            // But we can check if it actually changed? audio.currentTime changes constantly.
            setCurrentTime(audio.currentTime);
            if (isStalled) setIsStalled(false);
        };

        const handleDurationChange = () => setDuration(audio.duration);
        const handleWaiting = () => setIsStalled(true);
        const handlePlaying = () => {
            setIsStalled(false);
            setIsPlaying(true);
            setError(null);
        };
        const handlePause = () => setIsPlaying(false);
        const handleEnded = () => {
            setIsPlaying(false);
            if (isActive) {
                audio.currentTime = 0;
                audio.play().catch(() => { });
            }
        };
        const handleError = (e: Event) => {
            console.error("Audio Error:", e);
            setIsPlaying(false);
            setError('Error loading audio');
        };

        audio.addEventListener('timeupdate', handleTimeUpdate);
        audio.addEventListener('durationchange', handleDurationChange);
        audio.addEventListener('waiting', handleWaiting);
        audio.addEventListener('playing', handlePlaying);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('error', handleError);

        return () => {
            audio.removeEventListener('timeupdate', handleTimeUpdate);
            audio.removeEventListener('durationchange', handleDurationChange);
            audio.removeEventListener('waiting', handleWaiting);
            audio.removeEventListener('playing', handlePlaying);
            audio.removeEventListener('pause', handlePause);
            audio.removeEventListener('ended', handleEnded);
            audio.removeEventListener('error', handleError);
        };
    }, [audioRef.current, isActive]); // Only re-bind if the actual element changes or active state fundamental shifts require it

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
