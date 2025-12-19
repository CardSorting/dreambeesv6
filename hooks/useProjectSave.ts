
import { useState } from 'react';
import { resilientService } from '../services/core/resilientService';
import { trackError, trackAction } from '../utils/observability';
import { SaveProjectPayload } from '../utils/uploadQueue';

export const useProjectSave = () => {
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const saveProject = async (params: { userId: string } & SaveProjectPayload) => {
        setIsSaving(true);
        setSaveError(null);

        try {
            const { success, queued, error } = await resilientService.safeSaveProject({
                blob: params.blob,
                mimeType: params.mimeType,
                projectData: params.projectData
            }, params.userId);

            if (success) {
                trackAction('projectSaveCompleted');
                return true;
            } else if (queued) {
                // Return success-ish but with warning handling in UI if needed
                // OR throw a specific 'Queued' error if the UI expects a throw on failure?
                // The UI in useAudioRecorder expects a throw to set error state.
                // But if it's queued, we specifically want to say "Saved locally".
                throw new Error("Upload failed. Saved locally & will retry automatically.");
            } else {
                throw error || new Error("Failed to save project.");
            }

        } catch (err: any) {
            // If we threw "Saved locally", propagate it or handle it?
            // The useAudioRecorder does: setErrorMsg("Video saved locally, but upload failed: " + e.message); 
            // We want to preserve that UX.
            console.error('[useProjectSave] Save failed:', err);
            setSaveError(err.message);
            // trackError was already called in resilientService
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
