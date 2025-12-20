
import { DeepgramService } from '../dist/services/deepgramService.js';

// Mock DeepgramService to use the real formatToLrc logic but skip API calls
class MockDeepgramService extends DeepgramService {
    constructor() {
        super();
        this.deepgram = {}; // key not needed for local test
    }

    // Expose the protected method for testing
    testFormat(words, latencyOffset, duration) {
        return this['formatToLrc'](words, latencyOffset, duration);
    }
}

// Mock Data: Long Intro + Long Gap + Outro
const mockWords = [
    // Intro matches (starts at 30s)
    { word: "Start", start: 30.5, end: 31.0, confidence: 0.99 },

    // Tiny gap (ignored)
    { word: "LineEnd", start: 31.5, end: 32.0, confidence: 0.99, punctuated_word: "LineEnd." },

    // HUGE GAP (ends at 32.0, next starts at 60.0 -> 28s gap)
    { word: "NextSection", start: 60.0, end: 61.0, confidence: 0.99 }

    // End at 61.0. Song duration will be 90.0 (29s outro)
];

const LATENCY_OFFSET = -0.2;
const MOCK_DURATION = 90.0;

const runTest = async () => {
    console.log("🎵 Running Instrumental Tag Verification...");
    const service = new MockDeepgramService();

    const lrcOutput = service.testFormat(mockWords, LATENCY_OFFSET, MOCK_DURATION);

    console.log("-----------------------------------------");
    console.log("Generate LRC Output:\n");
    console.log(lrcOutput);
    console.log("\n-----------------------------------------");

    const lines = lrcOutput.split('\n');
    let passed = true;

    // Checks
    const expectedTags = [
        '[00:00.00] (Instrumental)',
        '[00:15.00] (Instrumental)',
        '[00:30.30]', // Start word (30.5 - 0.2)
        '[00:34.00] (Instrumental)', // Gap starts at 32.0. +2s = 34.0
        '[00:49.00] (Instrumental)', // 34 + 15 = 49
        '[01:03.00] (Instrumental)', // Outro: Last word end 61.0. +2s = 63.0 (1:03)
        '[01:18.00] (Instrumental)'  // Outro: 63 + 15 = 78 (1:18)
    ];

    expectedTags.forEach(tag => {
        const found = lines.some(l => l.includes(tag) || l.startsWith(tag));
        if (found) {
            console.log(`✅ Found expected tag: ${tag}`);
        } else {
            console.log(`❌ Missing expected tag: ${tag}`);
            passed = false;
        }
    });

    if (passed) {
        console.log("\n✨ INSTRUMENTAL TEST PASSED");
    } else {
        console.log("\n💀 INSTRUMENTAL TEST FAILED");
        process.exit(1);
    }
};

runTest();
