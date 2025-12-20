
import { api } from '../../lib/api';
import { storageService } from './storageService';
import { Scene } from '../../types';

export interface ProjectCreationData {
    userId: string;
    name: string;
    videoUrl: string;
    style: string;
    aspectRatio: '16:9' | '9:16';
    duration: number;
    lrcContent: string;
    scenes: Scene[];
}

export const projectService = {
    /**
     * Creates the project record in the database.
     */
    /**
     * Creates the project record in the database.
     */
    createProject: async (projectData: ProjectCreationData) => {
        return api.post('/projects', projectData);
    },

    /**
     * Orchestrates the full save process: Upload Video -> Create DB Record.
     * Use this for atomic-like saving.
     */
    saveFullProject: async (
        userId: string,
        videoBlob: Blob,
        mimeType: string,
        projectMeta: Omit<ProjectCreationData, 'userId' | 'videoUrl' | 'name'>
    ) => {
        console.log('[projectService] Starting full project save...');

        // 1. Upload Video
        const videoUrl = await storageService.uploadFile(videoBlob, mimeType, 'videos');
        console.log('[projectService] Video uploaded:', videoUrl);

        // 2. Create DB Record
        const name = `Video ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`;
        const project = await projectService.createProject({
            userId,
            name,
            videoUrl,
            ...projectMeta
        });

        return project;
    }
};
