import { LyricLine, LyricWord } from '../types';

/**
 * Parses a standard LRC string into an array of LyricLines.
 * Format: [mm:ss.xx] Lyric text
 */
export const parseLrc = (lrcString: string): LyricLine[] => {
  const lines = lrcString.split('\n');
  const result: LyricLine[] = [];
  const lineTimeRegex = /^\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]/;
  const wordTimeRegex = /<(\d{2}):(\d{2})(?:\.(\d{2,3}))?>/g;

  const parseTime = (match: RegExpExecArray | RegExpMatchArray): number => {
    const minutes = parseInt(match[1], 10);
    const seconds = parseInt(match[2], 10);
    const milliseconds = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0;
    return minutes * 60 + seconds + milliseconds / 1000;
  };

  for (const line of lines) {
    const trimmedLine = line.trim();
    const lineMatch = lineTimeRegex.exec(trimmedLine);

    if (lineMatch) {
      const lineTime = parseTime(lineMatch);
      let rawText = trimmedLine.replace(lineTimeRegex, '').trim();

      const words: LyricWord[] = [];
      let lastIndex = 0;
      let match;

      // Reset regex for global search
      wordTimeRegex.lastIndex = 0;

      while ((match = wordTimeRegex.exec(rawText)) !== null) {
        const wordText = rawText.substring(lastIndex, match.index).trim();
        if (wordText) {
          // The timestamp is for the NEXT word, so this word started at either 
          // lineTime (if first word) or the previous tag's time.
          const startTime = words.length === 0 ? lineTime : words[words.length - 1].time;
          words.push({ text: wordText, time: startTime });
        }
        lastIndex = match.index + match[0].length;
      }

      // Handle the last word after the last tag
      const remainingText = rawText.substring(lastIndex).trim();
      if (remainingText) {
        const startTime = words.length === 0 ? lineTime : parseTime(match || lineMatch); // Fallback logic
        // If we had tags, the last tag's time is the start of the final word.
        // But wordTimeRegex.exec is null now, so we need to use the last match we found.
      }

      // Refinement for better word-level timing parsing
      const cleanText = rawText.replace(wordTimeRegex, ' ').replace(/\s+/g, ' ').trim();

      // Re-parse with simplified approach for word tags
      const splitParts = rawText.split(/(<[^>]+>)/);
      const refinedWords: LyricWord[] = [];
      let currentStartTime = lineTime;

      for (const part of splitParts) {
        if (part.startsWith('<') && part.endsWith('>')) {
          const wMatch = /<(\d{2}):(\d{2})(?:\.(\d{2,3}))?>/.exec(part);
          if (wMatch) {
            currentStartTime = parseTime(wMatch);
          }
        } else {
          const textPart = part.trim();
          if (textPart) {
            // Split by space if there are multiple words between tags
            const subWords = textPart.split(/\s+/);
            subWords.forEach((sw, idx) => {
              refinedWords.push({
                text: sw,
                time: idx === 0 ? currentStartTime : currentStartTime // Simple approximation for sub-words
              });
            });
          }
        }
      }

      if (cleanText) {
        result.push({
          time: lineTime,
          text: cleanText,
          words: refinedWords.length > 0 ? refinedWords : undefined
        });
      }
    }
  }

  return result.sort((a, b) => a.time - b.time);
};

export const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};
