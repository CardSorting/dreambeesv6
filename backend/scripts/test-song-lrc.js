
import { DeepgramService } from '../dist/services/deepgramService.js';
import { logger } from '../dist/lib/logger.js';

// 1. Mock Infrastructure
logger.warn = () => { };
logger.error = () => { };

// 2. Subclass to access private methods for testing
class TestDeepgramService extends DeepgramService {
    testFormat(words, offset) {
        return this.formatToLrc(words, offset);
    }
}

// 3. Mock Data: "Twinkle Twinkle Little Star" (Simulated)
// Start late to test Instrumental tags
// Structure:
// Line 1: Twinkle(0.5-1.0) Twinkle(1.0-1.5) Little(1.5-2.0) Star(2.0-3.0)
// Gap: 1.0s
// Line 2: How(4.0-4.5) I(4.5-5.0) Wonder(5.0-6.0) What(6.0-6.5) You(6.5-7.0) Are(7.0-8.0)
const mockSongWords = [
    // Line 1
    { word: "Twinkle", start: 0.5, end: 1.0, confidence: 0.99 },
    { word: "Twinkle", start: 1.0, end: 1.5, confidence: 0.99 },
    { word: "Little", start: 1.5, end: 2.0, confidence: 0.99 },
    { word: "Star", start: 2.0, end: 3.0, confidence: 0.99, punctuated_word: "Star," }, // Punctuation check

    // Line 2 (Gap > 0.5s triggers new line)
    { word: "How", start: 4.0, end: 4.5, confidence: 0.99 },
    { word: "I", start: 4.5, end: 5.0, confidence: 0.99 },
    { word: "Wonder", start: 5.0, end: 6.0, confidence: 0.99 },
    { word: "What", start: 6.0, end: 6.5, confidence: 0.99 },
    { word: "You", start: 6.5, end: 7.0, confidence: 0.99 },
    { word: "Are", start: 7.0, end: 8.0, confidence: 0.99, punctuated_word: "Are!" }
];

const runTest = () => {
    console.log("🎵 Running Full Song LRC Verification...");
    console.log("-----------------------------------------");

    // Instantiate
    // Note: DEEPGRAM_API_KEY=dummy is needed in env to bypass constructor check if not mocked
    // But since we are only using formatToLrc (which is pure logic), the constructor check might run.
    // We will rely on the env var passed during execution.
    const service = new TestDeepgramService();

    // Configuration
    const LATENCY_OFFSET = -0.2; // The fix value we implemented

    // Execute
    const lrcOutput = service.testFormat(mockSongWords, LATENCY_OFFSET);

    console.log("Generate LRC Output:\n");
    console.log(lrcOutput);
    console.log("\n-----------------------------------------");

    // Verification Logic
    let allPassed = true;

    const check = (desc, condition) => {
        if (condition) {
            console.log(`✅ ${desc}`);
        } else {
            console.log(`❌ ${desc}`);
            allPassed = false;
        }
    };

    // Check 1: Output exists
    check("Output is not empty", lrcOutput.length > 0);

    // Check 2: Header Timestamps (Lines)
    // Line 1 should start at 0.5 - 0.2 = 0.3s -> [00:00.30]
    check("Line 1 starts at corrected time [00:00.30]", lrcOutput.includes("[00:00.30]"));

    // Line 2 should start at 4.0 - 0.2 = 3.8s -> [00:03.80]
    check("Line 2 starts at corrected time [00:03.80]", lrcOutput.includes("[00:03.80]"));

    // Check 3: Word Timestamps
    // 'Twinkle' (2nd) starts at 1.0 -> 0.8s
    check("Word 'Twinkle' (2nd) timestamp <00:00.80>", lrcOutput.includes("<00:00.80> Twinkle"));

    // 'Star,' starts at 2.0 -> 1.8s
    check("Word 'Star,' timestamp <00:01.80>", lrcOutput.includes("<00:01.80> Star,"));

    // Check 4: Punctuation Preservation
    check("Punctuation preserved ('Star,')", lrcOutput.includes("Star,"));
    check("Punctuation preserved ('Are!')", lrcOutput.includes("Are!"));

    // Check 5: Gap Handling
    // Line 1 ends at 3.0. Line 2 starts at 4.0.
    // The gap is handled by starting a new line. We verify we have 2 distinct lines.
    const lines = lrcOutput.split('\n');
    check("Generates exactly 2 lines", lines.length === 2);
    check("First line content matches", lines[0].includes("Twinkle <00:00.80> Twinkle <00:01.30> Little <00:01.80> Star,"));
    check("Second line content matches", lines[1].includes("How <00:04.30> I <00:04.80> Wonder"));

    // Final Result
    if (allPassed) {
        console.log("\n✨ TEST SUITE PASSED");
        process.exit(0);
    } else {
        console.error("\n💀 TEST SUITE FAILED");
        process.exit(1);
    }
};

runTest();
