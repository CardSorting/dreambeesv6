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

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();
    const lineMatch = lineTimeRegex.exec(trimmedLine);

    if (lineMatch) {
      const lineTime = parseTime(lineMatch);
      let rawText = trimmedLine.replace(lineTimeRegex, '').trim();

      // Refinement for better word-level timing parsing
      // Simplified approach: split by tags and process
      const splitParts = rawText.split(/(<[^>]+>)/);
      const refinedWords: LyricWord[] = [];
      let currentStartTime = lineTime;

      // First pass to extract text content without tags for the main line text
      const cleanText = rawText.replace(wordTimeRegex, '').replace(/\s+/g, ' ').trim();

      if (!cleanText) continue;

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
            subWords.forEach((sw) => {
              if (sw.trim()) {
                refinedWords.push({
                  text: sw.trim(),
                  time: currentStartTime
                });
              }
            });
          }
        }
      }

      result.push({
        time: lineTime,
        text: cleanText,
        words: refinedWords.length > 0 ? refinedWords : undefined
      });
    }
  }

  return result.sort((a, b) => a.time - b.time);
};

export const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};
