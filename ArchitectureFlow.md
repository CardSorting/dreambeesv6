
# Deep Dive: Resilience Architecture & Recording Flow

## 1. The Core Problem
In many web-based recording applications, robustness suffers due to:
1.  **Race Conditions**: "Stop" events fire before data is fully processed.
2.  **Network fragility**: Uploads fail if the user's connection drops for a second.
3.  **Data Loss**: If an upload fails, the recorded Blob (which exists only in memory) is lost forever when the user refreshes.

## 2. The Solution: Deterministic Linear Flow + Offline Resilience

We have completely refactored the application to solve these issues.

### A. The "Happy Path" (Linear Flow)
Instead of relying on event callbacks that may fire out of order, we use strictly `await`-ed Promises.

1.  **User Clicks Finish** -> calls `finishRecording()`.
2.  **Await Stop**: `const blob = await stopMediaRecording();`
    *   This waits for the `MediaRecorder` to flush its final buffer.
    *   It resolves **only** when the full `Blob` is ready.
3.  **Linear Handoff**: `await handleRecordingStop(blob);`
    *   We pass the blob directly to the save handler.
4.  **Save/Upload**: `resilientService` attempts to upload to Cloud.
5.  **Success**: UI transitions to "Completed".

### B. The "Failure Path" (Resilience)
What happens if the network is down or the upload crashes?

1.  **Catch Error**: `resilientService` catches the failure.
2.  **Queue Task**: The blob is NOT discarded. It's written to **IndexedDB** (`uploadQueue.ts`) via `uploadQueue.queueTask()`.
    *   *Note: IndexedDB is used because LocalStorage is too small (5MB limit).*
3.  **UI Feedback**: User sees "Upload failed. Saved locally & will retry automatically."
    *   The user's masterpiece is safe on their device.
4.  **Auto-Recovery**:
    *   **Trigger 1**: User reloads the page.
    *   **Trigger 2**: Device regains connectivity (`window.addEventListener('online')`).
5.  **Background Sync**: `useUploadRecovery.ts` wakes up, reads the queue, and uploads the file silently.

## 3. Architecture Visualization

```mermaid
sequenceDiagram
    participant User
    participant AudioRecorderHook
    participant MediaRecorderHook
    participant ResilientService
    participant IndexedDB
    participant CloudStorage

    User->>AudioRecorderHook: Click "Finish Recording"
    AudioRecorderHook->>MediaRecorderHook: await stopRecording()
    MediaRecorderHook->>MediaRecorderHook: Stop & Compile Blobs
    MediaRecorderHook-->>AudioRecorderHook: Resolve(VideoBlob)
    
    AudioRecorderHook->>ResilientService: safeSaveProject(Blob)
    
    alt Network is Online
        ResilientService->>CloudStorage: PUT Upload
        CloudStorage-->>ResilientService: 200 OK
        ResilientService-->>AudioRecorderHook: Success
        AudioRecorderHook->>User: Show "Completed"
    else Network Failure
        ResilientService->>CloudStorage: PUT Upload
        CloudStorage-->>ResilientService: Error!
        ResilientService->>IndexedDB: Queue Task (Blob)
        ResilientService-->>AudioRecorderHook: Queued (Success-ish)
        AudioRecorderHook->>User: Show "Saved Locally"
        
        note right of User: Later, when online...
        User->>App: Regain Connectivity
        App->>ResilientService: processPendingTasks()
        ResilientService->>IndexedDB: Read Tasks
        ResilientService->>CloudStorage: Retry Upload
    end
```

## 4. Key Components Explained

### `resilientService.ts`
The brain of the operation. It decides whether to go to the cloud or the local backup. It implements concurrency limits (max 3 parallel uploads) to avoid freezing the browser during recovery.

### `uploadQueue.ts`
The storage engine. It provides a generic interface (`UploadTaskType`) so we can store not just Videos, but also Images or any future asset types.

### `useRecording.ts`
The low-level interface. It now exposes a `stopRecording(): Promise<Blob>` method, which is the key to our deterministic flow. It effectively "promisifies" the standard DOM `MediaRecorder` API.

## 5. Verification
To verify this flow:
1.  **Block Network**: In DevTools, set Network Throttling to "Offline".
2.  **Record**: Make a short recording and finish.
3.  **Verify UI**: Ensure the "Saved locally" message appears.
4.  **Verify DB**: Check Application Tab -> IndexedDB -> `dreambees-offline-db`.
5.  **Reconnect**: Set Network to "No throttling".
6.  **Verify Sync**: Watch the Console for `[ResilientService] Recovered...`.
