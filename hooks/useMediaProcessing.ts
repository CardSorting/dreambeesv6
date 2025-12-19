import { useState } from 'react';

import { Scene } from '../types';
import { trackAction, trackError, trackPerformance } from '../utils/observability';
import { getAuth } from 'firebase/auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

const getAuthToken = async () => {
    const auth = getAuth();
    if (auth.currentUser) {
        return await auth.currentUser.getIdToken();
    }
    return '';
};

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
    setCurrentStep: (step: any) => void;
    selectedStyle: string;
    selectedGenre: string;
}

export const useMediaProcessing = ({
    setLrcContent,
    setScenes,
    setCurrentStep,
    selectedStyle,
    selectedGenre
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
                // uploadAudio(base64Data, file.type);
                const token = await getAuthToken();
                const uploadRes = await fetch(`${API_BASE_URL}/upload-media`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ audioBase64: base64Data, mimeType: file.type })
                });

                if (!uploadRes.ok) throw new Error('Upload failed');
                const uploadData = await uploadRes.json();
                audioUrl = uploadData.url;

                setProcessingStatus(prev => ({ ...prev, upload: 'success' }));
            } catch (uploadErr) {
                console.warn("Audio upload failed, falling back to base64 transmission:", uploadErr);
                setProcessingStatus(prev => ({ ...prev, upload: 'error' }));
                // We continue with base64
            }

            // 2. Parallel Execution of Analysis
            setProcessingStatus(prev => ({ ...prev, lyrics: 'loading', storyboard: 'loading' }));

            // const lyricsPromise = generateLrcFromAudio(audioUrl ? null : base64Data, file.type, audioUrl);
            const lyricsPromise = (async () => {
                const token = await getAuthToken();
                const res = await fetch(`${API_BASE_URL}/generate-lrc`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({
                        audioBase64: audioUrl ? null : base64Data,
                        audioUrl,
                        mimeType: file.type,
                        // songDuration passed if available, else optional
                    })
                });
                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.message || 'Lyrics generation failed');
                }
                const data = await res.json();
                return data.lrc;
            })();

            // const storyboardPromise = generateStoryboardFromAudio(audioUrl ? null : base64Data, file.type, selectedStyle, audioUrl);
            const storyboardPromise = (async () => {
                const token = await getAuthToken();
                const res = await fetch(`${API_BASE_URL}/generate-storyboard`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({
                        audioBase64: audioUrl ? null : base64Data,
                        audioUrl,
                        mimeType: file.type,
                        style: selectedStyle,
                        genre: selectedGenre
                    })
                });
                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.message || 'Storyboard generation failed');
                }
                const data = await res.json();
                return data.scenes;
            })();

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
                const rawScenes = storyboardResult.value;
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
            setErrorMsg(err.message.includes('TIMEOUT') ? "Server is busy, please try again in a few minutes." : err.message);
            setProcessingStatus({ upload: 'error', lyrics: 'error', storyboard: 'error' });
            trackError('processingFailed', err);
        }
    };

    // Queue processing logic for image generation
    const processSceneQueue = async (scenes: Scene[]) => {
        // Find first pending scene
        const pendingIndex = scenes.findIndex(s => s.status === 'pending');
        if (pendingIndex === -1) return;

        const sceneToProcess = scenes[pendingIndex];

        // Optimistic update to 'generating'
        setScenes((prev: Scene[]) => {
            const newScenes = [...prev];
            newScenes[pendingIndex] = { ...sceneToProcess, status: 'generating' };
            return newScenes;
        });

        try {
            const startGen = performance.now();
            // const imageUrl = await generateBackgroundImage(sceneToProcess.prompt);
            const token = await getAuthToken();
            const res = await fetch(`${API_BASE_URL}/generate-image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ prompt: sceneToProcess.prompt })
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.message || 'Image generation failed');
            }
            const data = await res.json();
            const imageUrl = data.imageUrl;
            trackPerformance('imageGeneration', performance.now() - startGen);

            setScenes((prev: Scene[]) => {
                const newScenes = [...prev];
                newScenes[pendingIndex] = { ...sceneToProcess, imageUrl, status: 'completed' };
                return newScenes;
            });
        } catch (err: any) {
            console.error(`Failed scene ${pendingIndex}`, err);
            trackError('sceneGenerationFailed', { index: pendingIndex, error: err });
            setScenes((prev: Scene[]) => {
                const newScenes = [...prev];
                newScenes[pendingIndex] = { ...sceneToProcess, status: 'error' };
                return newScenes;
            });
        }
    };

    return {
        startProcessing,
        processingStatus,
        errorMsg,
        setErrorMsg,
        processSceneQueue
    };
};
