
# Robust Fallover Strategy & Refactoring Report

## Overview
We have implemented a robust, centralized fallover strategy for all media uploads (Video and generic Files/Images). This ensures that if the primary upload to Cloud Storage (Firebase Storage) fails, the data is preserved locally in IndexedDB and automatically retried when possible.

## Architecture: Centralized Resilience

We moved away from ad-hoc `try/catch` blocks in components/hooks to a dedicated **Resilience Layer**.

### 1. Unified Offline Queue (`utils/uploadQueue.ts`)
*   **Generic**: Refactored to support multiple task types via `UploadTaskType` enum (`SAVE_PROJECT`, `UPLOAD_FILE`).
*   **Extensible**: Currently supports Video Projects and Generic Files (Images/Audio).
*   **Typed**: Uses Discriminated Unions for type-safe payloads.

### 2. Resilient Service (`services/core/resilientService.ts`)
*   **Facade Pattern**: Acts as the single entry point for "Safe" operations.
*   **Methods**:
    *   `safeSaveProject`: Orchestrates video upload + DB creation. Fallback to `SAVE_PROJECT` task.
    *   `safeUploadFile`: Orchestrates generic file upload. Fallback to `UPLOAD_FILE` task.
    *   `processPendingTasks`: Centralized recovery logic that knows how to execute each task type.
*   **Optimizations**:
    *   **Concurrency**: Processes up to 3 tasks in parallel to speed up recovery without saturating network.
    *   **Observability**: Integrated atomic tracking (`trackAction`, `trackError`) for every step (Success, Failed, Queued, Recovered).

### 3. Smart Recovery Hook (`hooks/useUploadRecovery.ts`)
*   **Event-Driven**: Instead of just running on load, it now listens for the `online` window event.
*   **Instant Recovery**: As soon as the user's connection returns, the recovery process kicks in immediately.

### 4. Deterministic Recording Flow
*   **Async/Await**: Refactored `useRecording` and `useAudioRecorder` to use Promises for the stop action.
*   **Strict Sequencing**: The upload logic now *only* runs after the recording has successfully resolved a Blob, completely eliminating race conditions.
*   **Linear Flow**: `await stopRecording()` -> `await uploadFromBlob()`. This guarantees the UI state perfectly matches the actual background process.

### 5. Project Service (`services/data/projectService.ts`)
*   **Separation of Concerns**: Extracted business logic from `useProjectSave` hook.
*   **Responsibility**: strictly handles the mechanics of "Upload Video" -> "Create DB Record".

## Handling Images
The infrastructure is now ready for robust image uploads.
*   **How to use**: Call `resilientService.safeUploadFile({ blob: imageBlob, folder: 'images', ... }, userId)`.
*   **Outcome**: If the upload fails, it is transparently queued and retried later.

## Benefits
*   **DRY**: Retry/Queue logic is written once in `resilientService`, not duplicated across every upload hook.
*   **Robustness**: All critical user data (videos, images) is protected against network instability.
*   **Maintainability**: Clear separation between UI (React Hooks), Business Logic (Project Service), and Infrastructure (Resilient Service, Upload Queue).
*   **Performance**: Concurrency limits prevent browser freeze during bulk recovery.
