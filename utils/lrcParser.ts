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

      // New robust parsing for tags including "gap" tags (e.g. <00:01.00> Word <00:01.50> <00:02.00> NextWord)
      // We want to capture every timestamp and associate it with the text following it (if any)

      // 1. Find all matches of tags and their positions
      const matches = [...rawText.matchAll(/<(\d{2}):(\d{2})(?:\.(\d{2,3}))?>/g)];

      if (matches.length > 0) {
        let lastIndex = 0;

        matches.forEach((match, idx) => {
          const time = parseTime(match);
          const tagEndIndex = match.index! + match[0].length;

          // Text belonging to this tag is everything until the next tag or end of string
          const nextTagIndex = matches[idx + 1] ? matches[idx + 1].index! : rawText.length;
          const content = rawText.slice(tagEndIndex, nextTagIndex).trim();

          // Always push a word entry if we have a tag. 
          // If content is empty/gap, it acts as an anchor for the previous word's end.
          refinedWords.push({
            text: content, // Can be empty string ""
            time: time
          });
        });
      } else {
        // Fallback if no word tags found but line tag exists
        // (Though usually we expect tags now)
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
