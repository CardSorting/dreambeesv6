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
                if (audioRef.current) {
                    audioRef.current.pause();
                    // Do NOT remove attribute or load(), as this can break React Strict Mode re-mounts
                    // where the DOM node is reused or props aren't re-applied.
                    // audioRef.current.removeAttribute('src'); 
                    // audioRef.current.load();
                }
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
        // Ensure processed
        if (isActive) {
            // audio.load(); // autoPlay handles load usually, but explicit load ensures reset
        }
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
            // Directly play to preserve user gesture token (if any)
            if (!isMounted.current || !activeRef.current) return;

            // If autoPlay is set on the element, it might already be playing.
            if (!audio.paused) {
                setIsPlaying(true);
            }

            console.log(`[useVideoPlayback] Attempting play() for ${video.id}`);
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise
                    .then(() => {
                        // If we became inactive while waiting for play to start, pause immediately
                        if (!activeRef.current) {
                            console.log(`[useVideoPlayback] became inactive, pausing ${video.id}`);
                            audio.pause();
                        } else {
                            console.log(`[useVideoPlayback] Play SUCCESS for ${video.id}`);
                            if (isMounted.current) setIsPlaying(true);
                        }
                    })
                    .catch((err) => {
                        // AbortError is expected if we pause while loading or rapidly scroll
                        if (err.name === 'AbortError') {
                            console.log(`[useVideoPlayback] Play Aborted for ${video.id}`);
                            return;
                        }

                        console.warn(`[useVideoPlayback] Autoplay prevented for ${video.id}:`, err);
                        if (isMounted.current) {
                            setIsPlaying(false);
                            if (err.name === 'NotAllowedError') {
                                setError('Tap to play');
                            }
                        }
                    });
            }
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
            const err = audio.error;
            const errorMap = {
                1: 'MEDIA_ERR_ABORTED',
                2: 'MEDIA_ERR_NETWORK',
                3: 'MEDIA_ERR_DECODE',
                4: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
            };
            const code = err ? err.code : 0;
            const msg = err ? err.message : 'Unknown';
            const type = errorMap[code as keyof typeof errorMap] || 'UNKNOWN';

            console.error(`[useVideoPlayback] Audio Error for ${video.id}:`, { code, type, msg, src: audio.src, networkState: audio.networkState });

            if (isMounted.current) {
                setIsPlaying(false);
                setError(`Error: ${type} (${code})`);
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
        play: () => {
            console.log(`[useVideoPlayback] Manual play requested for ${video.id}`);
            return audioRef.current?.play().catch(e => {
                console.error(`[useVideoPlayback] Manual play failed:`, e);
                // If manual play fails with NotAllowed, we must prompt again or stick to error
                if (isMounted.current) setError('Tap to play');
            });
        },
        pause: () => audioRef.current?.pause()
    };
};
