import { LyricLine, Scene } from '../../types';

export type WorkerMessageType =
    | 'INIT'
    | 'RESIZE'
    | 'SYNC'
    | 'AUDIO_DATA'
    | 'ADD_BITMAP'
    | 'REMOVE_BITMAP'
    | 'PLAY_STATE';

export interface WorkerPayload {
    INIT: {
        canvas: OffscreenCanvas;
        width: number;
        height: number;
        dpr: number;
    };
    RESIZE: {
        width: number;
        height: number;
        dpr: number;
    };
    SYNC: {
        lyrics: LyricLine[];
        scenes: Scene[];
        watermarkText: string;
        currentTime: number;
    };
    AUDIO_DATA: Uint8Array;
    ADD_BITMAP: {
        url: string;
        bitmap: ImageBitmap;
    };
    REMOVE_BITMAP: {
        url: string;
    };
    PLAY_STATE: {
        isPlaying: boolean;
    };
}

export interface WorkerMessage<T extends WorkerMessageType> {
    type: T;
    payload: WorkerPayload[T];
}
