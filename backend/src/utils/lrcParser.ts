export interface LyricLine {
    time: number;
    text: string;
}

export const parseLrc = (lrcContent: string): LyricLine[] => {
    if (!lrcContent) return [];

    const lines = lrcContent.split('\n');
    const lyrics: LyricLine[] = [];
    const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;

    for (const line of lines) {
        const match = timeRegex.exec(line);
        if (match) {
            const minutes = parseInt(match[1], 10);
            const seconds = parseInt(match[2], 10);
            const milliseconds = parseInt(match[3], 10);

            // Convert to seconds
            // standard limits milliseconds to 2 or 3 digits. 
            // if 2 digits (e.g. 50), it usually means 500ms (centi-seconds)
            // if 3 digits (e.g. 500), it is milliseconds.
            // However, common format is usually centiseconds (xx).
            // Let's assume standard behavior: if 2 digits, treat as centiseconds.

            const timeInSeconds = minutes * 60 + seconds + (milliseconds / (match[3].length === 3 ? 1000 : 100));
            const text = line.replace(timeRegex, '').trim();

            if (text) {
                lyrics.push({ time: timeInSeconds, text });
            }
        }
    }

    return lyrics;
};
