import { useMemo, useEffect } from 'react';
import { Scene } from '../types';
import { findActiveScene } from '../utils/videoUtils';

export const useSceneSync = (scenes: Scene[], currentTime: number) => {
    const currentScene = useMemo(() => {
        return findActiveScene(scenes, currentTime);
    }, [scenes, currentTime]);

    // Preload next scene image
    useEffect(() => {
        if (!currentScene || !scenes) return;

        const currentIndex = scenes.indexOf(currentScene);
        if (currentIndex === -1) return;

        const nextScene = scenes[currentIndex + 1];
        if (nextScene?.imageUrl) {
            const img = new Image();
            img.src = nextScene.imageUrl;
        }
    }, [currentScene, scenes]);

    return currentScene;
};
