import { VisualizerEngine, VisualizerState } from '../../utils/visualizer/engine';

export class VisualizerService {
    private static instance: VisualizerService;
    private engine: VisualizerEngine;

    private constructor() {
        this.engine = new VisualizerEngine();
    }

    public static getInstance(): VisualizerService {
        if (!VisualizerService.instance) {
            VisualizerService.instance = new VisualizerService();
        }
        return VisualizerService.instance;
    }

    public getEngine(): VisualizerEngine {
        return this.engine;
    }

    // Future expansion: telemetry, performance monitoring, etc.
    public trackFrame() {
        // Implement performance tracking
    }
}

export const visualizerService = VisualizerService.getInstance();
