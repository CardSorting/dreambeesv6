import { useState } from 'react';
import { storageService } from '../services/data/storageService';
import { mediaService } from '../services/data/mediaService'; // Keeping for createProject for now, or move project creation too
import { trackError, trackAction } from '../utils/observability';
import { Scene } from '../types';

interface SaveProjectParams {
    userId: string;
    blob: Blob;
    mimeType: string;
    projectData: {
        style: string;
        aspectRatio: '16:9' | '9:16';
        duration: number;
        lrcContent: string;
        scenes: Scene[];
    };
}

export const useProjectSave = () => {
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const saveProject = async ({ userId, blob, mimeType, projectData }: SaveProjectParams) => {
        setIsSaving(true);
        setSaveError(null);

        try {
            // 1. Upload Video
            console.log('[useProjectSave] Uploading video to storage...');
            const videoUrl = await storageService.uploadFile(blob, mimeType, 'videos');
            console.log('[useProjectSave] Video uploaded successfully:', videoUrl);

            // 2. Create Project
            console.log('[useProjectSave] Creating project record in backend...');
            const project = await mediaService.createProject({
                userId,
                name: `Video ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`,
                videoUrl,
                style: projectData.style,
                aspectRatio: projectData.aspectRatio,
                duration: projectData.duration,
                lrcContent: projectData.lrcContent,
                scenes: projectData.scenes
            });
            console.log('[useProjectSave] Project record created:', (project as any).id);

            trackAction('projectSaved', { projectId: (project as any).id });
            return project;

        } catch (err: any) {
            console.error('[useProjectSave] Project save failed:', err);
            setSaveError(err.message || 'Failed to save project');
            trackError('projectSaveFailed', err);
            throw err;
        } finally {
            setIsSaving(false);
        }
    };

    return {
        isSaving,
        saveError,
        saveProject
    };
};
