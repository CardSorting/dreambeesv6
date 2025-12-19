import { useState, useEffect } from 'react';
import { LyricLine, Scene } from '../types';
import { parseLrc } from '../utils/lrcParser';

export const useProjectState = () => {
    // Defines step flow
    const [currentStep, setCurrentStep] = useState<'upload' | 'processing' | 'studio' | 'export' | 'collections'>('upload');

    // Source Data
    const [audioSrc, setAudioSrc] = useState<string | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);

    // Derived content
    const [lrcContent, setLrcContent] = useState<string>("");
    const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);
    const [scenes, setScenes] = useState<Scene[]>([]);

    // Config
    const [selectedStyle, setSelectedStyle] = useState<string>("Cinematic");
    const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
    const [hasApiKey, setHasApiKey] = useState(false);

    // Parse lyrics whenever content changes
    useEffect(() => {
        setParsedLyrics(parseLrc(lrcContent));
    }, [lrcContent]);

    return {
        currentStep, setCurrentStep,
        audioSrc, setAudioSrc,
        audioFile, setAudioFile,
        lrcContent, setLrcContent,
        parsedLyrics,
        scenes, setScenes,
        selectedStyle, setSelectedStyle,
        aspectRatio, setAspectRatio,
        hasApiKey, setHasApiKey
    };
};
