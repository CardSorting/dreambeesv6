import { describe, it, expect } from 'vitest';
import { parseLrc } from './lrcParser';

describe('lrcParser', () => {
    it('should parse standard LRC format', () => {
        const lrc = '[00:10.00] Line one\n[00:15.50] Line two';
        const result = parseLrc(lrc);
        expect(result).toHaveLength(2);
        expect(result[0].time).toBe(10);
        expect(result[0].text).toBe('Line one');
        expect(result[1].time).toBe(15.5);
    });

    it('should parse enhanced word-level LRC format', () => {
        const lrc = '[00:10.00] This <00:10.50> is <00:10.80> a <00:11.00> test';
        const result = parseLrc(lrc);
        expect(result).toHaveLength(1);
        expect(result[0].text).toBe('This is a test');
        expect(result[0].words).toHaveLength(4);
        expect(result[0].words?.[0].text).toBe('This');
        expect(result[0].words?.[0].time).toBe(10);
        expect(result[0].words?.[1].text).toBe('is');
        expect(result[0].words?.[1].time).toBe(10.5);
        expect(result[0].words?.[2].text).toBe('a');
        expect(result[0].words?.[2].time).toBe(10.8);
        expect(result[0].words?.[3].text).toBe('test');
        expect(result[0].words?.[3].time).toBe(11);
    });

    it('should handle multiple tags and wrap words correctly', () => {
        const lrc = '[00:01.00] Hello <00:01.50> world <00:02.00> again';
        const result = parseLrc(lrc);
        expect(result[0].words).toHaveLength(3);
        expect(result[0].words?.[1].text).toBe('world');
        expect(result[0].words?.[1].time).toBe(1.5);
    });
});
