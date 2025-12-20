
export function convertDeepgramToLrc(response: any): string {
    if (!response || !response.results) {
        return "";
    }

    // 1. Try to use Deepgram's "utterances" (smart grouping by the model)
    const utterances = response.results.utterances;
    if (utterances && Array.isArray(utterances) && utterances.length > 0) {
        return formatUtterancesToLrc(utterances);
    }

    // 2. Fallback: Manually group "words" into lines if utterances are missing
    // This handles the "intelligent grouping" requirement explicitly in code
    const words = response.results.channels?.[0]?.alternatives?.[0]?.words;
    if (words && Array.isArray(words) && words.length > 0) {
        return groupWordsToLines(words);
    }

    return "";
}

function formatUtterancesToLrc(utterances: any[]): string {
    return utterances.map((utt: any) => {
        const start = utt.start;
        const text = utt.transcript.trim();
        if (!text) return null;
        return `${formatTime(start)}${text}`;
    }).filter(Boolean).join('\n');
}

/**
 * Intelligently groups individual words into LRC lines based on:
 * - Significant pauses between words (e.g. > 0.5s)
 * - Punctuation ending a sentence
 * - Maximum line length (to avoid huge scaling text)
 */
function groupWordsToLines(words: any[]): string {
    const PAUSE_THRESHOLD = 0.5; // Seconds of silence to trigger a new line
    const MAX_CHARS_PER_LINE = 50; // Soft limit for visual comfort

    let lines: string[] = [];
    let currentLineWords: string[] = [];
    let currentLineStartTime = 0;
    let lastWordEndTime = 0;
    let currentLineLength = 0;

    words.forEach((wordObj, index) => {
        const word = wordObj.word;
        const start = wordObj.start;
        const end = wordObj.end;
        const punctuated_word = wordObj.punctuated_word || word;

        // Initialize first line
        if (index === 0) {
            currentLineStartTime = start;
        }

        // Calculate pause from previous word
        const timeSinceLastWord = index > 0 ? start - lastWordEndTime : 0;

        // Determine if we should break the line BEFORE this word
        const isPauseBreak = timeSinceLastWord > PAUSE_THRESHOLD;
        const isLengthBreak = currentLineLength > MAX_CHARS_PER_LINE;

        // Check if the PREVIOUS word ended with sentence-ending punctuation
        // (If the previous word ended a sentence, we should have probably broken already, 
        // but if we are just processing the stream, a punctuation break usually happens AFTER the word.
        // So we check if the PREVIOUS word had punctuation to decide if CURRENT word starts new line)
        const prevWord = index > 0 ? (words[index - 1].punctuated_word || "") : "";
        const isPunctuationBreak = /[.!?]$/.test(prevWord);

        if ((isPauseBreak || isLengthBreak || isPunctuationBreak) && currentLineWords.length > 0) {
            // Flush current line
            lines.push(`${formatTime(currentLineStartTime)}${currentLineWords.join(' ')}`);

            // Start new line
            currentLineWords = [];
            currentLineStartTime = start;
            currentLineLength = 0;
        }

        // Add word to current line
        currentLineWords.push(punctuated_word);
        currentLineLength += punctuated_word.length + 1; // +1 for space
        lastWordEndTime = end;
    });

    // Flush remaining words
    if (currentLineWords.length > 0) {
        lines.push(`${formatTime(currentLineStartTime)}${currentLineWords.join(' ')}`);
    }

    return lines.join('\n');
}

function formatTime(seconds: number): string {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    const ms = Math.floor((seconds - Math.floor(seconds)) * 100);

    const minStr = min.toString().padStart(2, '0');
    const secStr = sec.toString().padStart(2, '0');
    const msStr = ms.toString().padStart(2, '0');

    return `[${minStr}:${secStr}.${msStr}]`;
}
