import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { LyricLine, Scene, ProjectConcept } from '../types';
import { parseLrc } from '../utils/lrcParser';

interface ProjectState {
    // Flow
    currentStep: 'upload' | 'processing' | 'studio' | 'export' | 'collections';
    setCurrentStep: (step: 'upload' | 'processing' | 'studio' | 'export' | 'collections') => void;

    // Data
    audioSrc: string | null;
    setAudioSrc: (src: string | null) => void;
    audioFile: File | null;
    setAudioFile: (file: File | null) => void;
    lrcContent: string;
    setLrcContent: (content: string) => void;
    parsedLyrics: LyricLine[];
    scenes: Scene[];
    setScenes: (scenes: Scene[] | ((prev: Scene[]) => Scene[])) => void;
    concept: ProjectConcept | null;
    setConcept: (concept: ProjectConcept | null) => void;

    // Config
    selectedStyle: string;
    setSelectedStyle: (style: string) => void;
    selectedGenre: string;
    setSelectedGenre: (genre: string) => void;
    aspectRatio: '16:9' | '9:16';
    setAspectRatio: (ar: '16:9' | '9:16') => void;
    hasApiKey: boolean;
    setHasApiKey: (has: boolean) => void;

    // Playback State (Now Global)
    isPlaying: boolean;
    setIsPlaying: (playing: boolean) => void;
    currentTime: number;
    setCurrentTime: (time: number) => void;
    duration: number;
    setDuration: (duration: number) => void;
    volume: number;
    setVolume: (volume: number) => void;
}

const ProjectContext = createContext<ProjectState | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    // Flow
    const [currentStep, setCurrentStep] = useState<'upload' | 'processing' | 'studio' | 'export' | 'collections'>('upload');

    // Data
    const [audioSrc, setAudioSrc] = useState<string | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [lrcContent, setLrcContent] = useState<string>("");
    const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);
    const [scenes, setScenes] = useState<Scene[]>([]);
    const [concept, setConcept] = useState<ProjectConcept | null>(null);

    // Config
    const [selectedStyle, setSelectedStyle] = useState<string>("Cinematic");
    const [selectedGenre, setSelectedGenre] = useState<string>("Pop");
    const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('9:16');
    const [hasApiKey, setHasApiKey] = useState(false);

    // Playback
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);

    // Auto-parse lyrics
    useEffect(() => {
        setParsedLyrics(parseLrc(lrcContent));
    }, [lrcContent]);

    const value = {
        currentStep, setCurrentStep,
        audioSrc, setAudioSrc,
        audioFile, setAudioFile,
        lrcContent, setLrcContent,
        parsedLyrics,
        scenes, setScenes,
        concept, setConcept,
        selectedStyle, setSelectedStyle,
        selectedGenre, setSelectedGenre,
        aspectRatio, setAspectRatio,
        hasApiKey, setHasApiKey,
        isPlaying, setIsPlaying,
        currentTime, setCurrentTime,
        duration, setDuration,
        volume, setVolume
    };

    return (
        <ProjectContext.Provider value={value}>
            {children}
        </ProjectContext.Provider>
    );
};

export const useProject = () => {
    const context = useContext(ProjectContext);
    if (!context) {
        throw new Error('useProject must be used within a ProjectProvider');
    }
    return context;
};
