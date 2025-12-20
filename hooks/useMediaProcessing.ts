import { useState } from 'react';

import { Scene } from '../types';
import { trackAction, trackError, trackPerformance } from '../utils/observability';
import { aiService } from '../services/ai/aiService';
import { storageService } from '../services/data/storageService';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};

interface UseMediaProcessingProps {
    setLrcContent: (content: string) => void;
    setScenes: (scenes: Scene[] | ((prev: Scene[]) => Scene[])) => void;
    setConcept: (concept: any) => void;
    setCurrentStep: (step: any) => void;
    selectedStyle: string;
    selectedGenre: string;
    aspectRatio: string;
}

export const useMediaProcessing = ({
    setLrcContent,
    setScenes,
    setConcept,
    setCurrentStep,
    selectedStyle,
    selectedGenre,
    aspectRatio
}: UseMediaProcessingProps) => {
    const [processingStatus, setProcessingStatus] = useState({
        lyrics: 'idle',
        storyboard: 'idle',
        upload: 'idle'
    } as { lyrics: string, storyboard: string, upload: string });
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const startProcessing = async (file: File) => {
        const startTime = performance.now();
        trackAction('startProcessing', { fileName: file.name, fileSize: file.size, style: selectedStyle });

        try {
            if (file.size > 25 * 1024 * 1024) {
                throw new Error("File is too large (max 25MB).");
            }

            const base64Full = await fileToBase64(file);
            const base64Data = base64Full.split(',')[1];

            // 1. Reset Status
            setProcessingStatus({ upload: 'loading', lyrics: 'idle', storyboard: 'idle' });

            // 1.5 Upload audio first to get a URL
            let audioUrl: string | undefined;
            try {
                const folder = file.type.startsWith('video') ? 'videos' : 'audio';
                audioUrl = await storageService.uploadFile(file, file.type, folder);
                setProcessingStatus(prev => ({ ...prev, upload: 'success' }));
            } catch (uploadErr) {
                console.warn("Audio upload failed, falling back to base64 transmission:", uploadErr);
                setProcessingStatus(prev => ({ ...prev, upload: 'error' }));
                // We continue with base64
            }

            // 2. Parallel Execution of Analysis
            setProcessingStatus(prev => ({ ...prev, lyrics: 'loading', storyboard: 'loading' }));

            const lyricsPromise = aiService.generateLyrics(audioUrl || null, audioUrl ? null : base64Data, file.type);
            const storyboardPromise = aiService.generateStoryboard(
                audioUrl || null,
                audioUrl ? null : base64Data,
                file.type,
                selectedStyle,
                selectedGenre,
                aspectRatio
            );

            const [lyricsResult, storyboardResult] = await Promise.allSettled([lyricsPromise, storyboardPromise]);

            // 3. Handle Results
            if (lyricsResult.status === 'fulfilled') {
                setLrcContent(lyricsResult.value);
                setProcessingStatus((prev: any) => ({ ...prev, lyrics: 'success' }));
            } else {
                console.error("Lyrics failed", lyricsResult.reason);
                setLrcContent("[00:00.00] (Lyrics generation failed - please edit manually)");
                setProcessingStatus((prev: any) => ({ ...prev, lyrics: 'error' }));
                trackError('lyricsGenerationFailed', lyricsResult.reason);
            }

            if (storyboardResult.status === 'fulfilled') {
                const { scenes: rawScenes, lrc, concept } = storyboardResult.value as any;

                // If storyboard gave us LRC, use it as primary/fallback
                if (lrc && lrc.trim().length > 0) {
                    setLrcContent(lrc);
                    setProcessingStatus(prev => ({ ...prev, lyrics: 'success' }));
                }

                if (concept) {
                    setConcept(concept);
                }

                const safeScenes = Array.isArray(rawScenes) && rawScenes.length > 0 ? rawScenes : [{
                    time: 0, description: "Start", prompt: `Abstract ${selectedStyle} music visualization, 8k`
                }];

                const sceneObjects: Scene[] = safeScenes.map((s: any, idx: number) => ({
                    id: `scene-${idx}`,
                    time: s.time || (idx * 15),
                    description: s.description || `Scene ${idx + 1}`,
                    prompt: s.prompt || "Abstract visuals",
                    imageUrl: null,
                    status: 'pending'
                }));

                setScenes(sceneObjects);
                setProcessingStatus((prev: any) => ({ ...prev, storyboard: 'success' }));

                setTimeout(() => setCurrentStep('studio'), 800);
            } else {
                const error = storyboardResult.reason;
                const message = error.message || "Failed to generate visual storyboard.";
                throw new Error(`${message} Please try again.`);
            }

            trackPerformance('processingDuration', performance.now() - startTime);

        } catch (err: any) {
            console.error(err);
            const isQuota = err.message?.includes('QUOTA_EXHAUSTED') || err.message?.includes('429');
            setErrorMsg(isQuota ? "Daily AI limit reached. Please try again tomorrow." : (err.message.includes('TIMEOUT') ? "Server is busy, please try again in a few minutes." : err.message));
            setProcessingStatus({ upload: 'error', lyrics: 'error', storyboard: 'error' });
            trackError('processingFailed', err);
        }
    };

    // Queue processing logic for image generation
    const processSceneQueue = async (scenes: Scene[]) => {
        // World-Class Alignment: Process multiple pending scenes in parallel
        // Since backend pre-generates and caches, many will be instant cache hits.
        const CONCURRENCY_LIMIT = 3;
        const activeCount = scenes.filter(s => s.status === 'generating').length;

        if (activeCount >= CONCURRENCY_LIMIT) return;

        const pendingIndices = scenes
            .map((s, idx) => s.status === 'pending' ? idx : -1)
            .filter(idx => idx !== -1)
            .slice(0, CONCURRENCY_LIMIT - activeCount);

        if (pendingIndices.length === 0) return;

        // Process selected pending scenes
        pendingIndices.forEach(async (pendingIndex) => {
            const sceneToProcess = scenes[pendingIndex];

            // Update to 'generating'
            setScenes((prev: Scene[]) => {
                const newScenes = [...prev];
                newScenes[pendingIndex] = { ...sceneToProcess, status: 'generating' };
                return newScenes;
            });

            try {
                const startGen = performance.now();
                const imageUrl = await aiService.generateImage(sceneToProcess.prompt, aspectRatio);
                trackPerformance('imageGeneration', performance.now() - startGen);

                setScenes((prev: Scene[]) => {
                    const newScenes = [...prev];
                    newScenes[pendingIndex] = { ...sceneToProcess, imageUrl, status: 'completed' };
                    return newScenes;
                });
            } catch (err: any) {
                const isQuota = err.message?.includes('QUOTA_EXHAUSTED') || err.message?.includes('429');
                console.error(`Failed scene ${pendingIndex}`, err);
                trackError('sceneGenerationFailed', { index: pendingIndex, error: err });

                if (isQuota) {
                    setErrorMsg("AI Daily Limit Reached. Remaining scenes paused.");
                    setScenes((prev: Scene[]) => prev.map(s => (s.status === 'pending' || s.status === 'generating') ? { ...s, status: 'error' as const } : s));
                } else {
                    setScenes((prev: Scene[]) => {
                        const newScenes = [...prev];
                        newScenes[pendingIndex] = { ...sceneToProcess, status: 'error' };
                        return newScenes;
                    });
                }
            }
        });
    };

    return {
        startProcessing,
        processingStatus,
        errorMsg,
        setErrorMsg,
        processSceneQueue
    };
};
