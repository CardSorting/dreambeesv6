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

    // Safeguards for async operations and loops
    const isMounted = useRef(false);
    const activeRef = useRef(isActive);

    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
            // Force pause on unmount to prevent background audio
            activeRef.current = false;
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.removeAttribute('src'); // Detach media
                audioRef.current.load();
            }
        };
    }, []);

    useEffect(() => {
        activeRef.current = isActive;
    }, [isActive]);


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
    }, [video.id]);


    // Handle Play/Pause based on Active State
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isActive) {
            // Safety: attempt play
            // Small timeout to allow DOM to settle / other implementations to pause
            const playTimeout = setTimeout(() => {
                if (!isMounted.current || !activeRef.current) return;

                const playPromise = audio.play();
                if (playPromise !== undefined) {
                    playPromise
                        .then(() => {
                            // If we became inactive while waiting for play to start, pause immediately
                            if (!activeRef.current) {
                                audio.pause();
                            } else {
                                if (isMounted.current) setIsPlaying(true);
                            }
                        })
                        .catch((err) => {
                            // AbortError is expected if we pause while loading or rapidly scroll
                            if (err.name === 'AbortError') return;

                            console.warn(`Autoplay prevented for ${video.id}:`, err);
                            if (isMounted.current) {
                                setIsPlaying(false);
                                if (err.name === 'NotAllowedError') {
                                    setError('Tap to play');
                                }
                            }
                        });
                }
            }, 50);

            return () => clearTimeout(playTimeout);
        } else {
            // Force pause if inactive
            audio.pause();
            if (isMounted.current) setIsPlaying(false);
        }
    }, [isActive, video.id]);


    // Event Listeners - Bind once per audio element reference
    // We remove isActive from dependency array and use activeRef to avoid re-binding listeners constantly
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleTimeUpdate = () => {
            if (isMounted.current) {
                setCurrentTime(audio.currentTime);
                if (isStalled) setIsStalled(false);
            }
        };

        const handleDurationChange = () => {
            if (isMounted.current) setDuration(audio.duration);
        };

        const handleWaiting = () => {
            if (isMounted.current) setIsStalled(true);
        };

        const handlePlaying = () => {
            if (isMounted.current) {
                setIsStalled(false);
                setIsPlaying(true);
                setError(null);
            }
        };

        const handlePause = () => {
            if (isMounted.current) setIsPlaying(false);
        };

        const handleEnded = () => {
            if (isMounted.current) setIsPlaying(false);

            // Check ref to see if we should still be playing
            if (activeRef.current) {
                audio.currentTime = 0;
                // Small timeout to prevent immediate recursion stack overflow if something is broken
                setTimeout(() => {
                    if (activeRef.current && isMounted.current) {
                        const p = audio.play();
                        if (p !== undefined) p.catch(() => { });
                    }
                }, 100);
            }
        };

        const handleError = (e: Event) => {
            console.error("Audio Error:", e);
            if (isMounted.current) {
                setIsPlaying(false);
                setError('Error loading audio');
            }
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
    }, [audioRef.current]);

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
