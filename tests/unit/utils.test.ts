import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
    cn,
    generateSlug,
    escapeRegex,
    splitIntoSegments,
    getVoice,
    formatDuration,
    serializeData
} from '@/lib/utils';
import { DEFAULT_VOICE, voiceOptions } from '@/lib/constants';

describe('Unit: lib/utils.ts', () => {
    describe('cn()', () => {
        it('merges class names correctly', () => {
            const result = cn('bg-red-500', 'text-white');
            assert.strictEqual(result, 'bg-red-500 text-white');
        });

        it('handles conditional class names', () => {
            const isSelected = true;
            const isFalsy = false;
            const result = cn('base-class', isSelected && 'active', isFalsy && 'inactive');
            assert.strictEqual(result, 'base-class active');
        });

        it('resolves conflicting tailwind classes', () => {
            const result = cn('p-2', 'p-4');
            assert.strictEqual(result, 'p-4');
        });
    });

    describe('generateSlug()', () => {
        it('removes file extensions and lowercases', () => {
            assert.strictEqual(generateSlug('Atomic Habits.pdf'), 'atomic-habits');
            assert.strictEqual(generateSlug('My_Notes.txt'), 'my-notes');
        });

        it('replaces spaces and underscores with hyphens', () => {
            assert.strictEqual(generateSlug('Clean Code Robert Martin'), 'clean-code-robert-martin');
            assert.strictEqual(generateSlug('deep__work_summary'), 'deep-work-summary');
        });

        it('strips special characters and trims leading or trailing hyphens', () => {
            assert.strictEqual(generateSlug('---Hello! World???---'), 'hello-world');
            assert.strictEqual(generateSlug('Rich Dad, Poor Dad: What the Rich Teach'), 'rich-dad-poor-dad-what-the-rich-teach');
        });
    });

    describe('escapeRegex()', () => {
        it('escapes all regex special characters', () => {
            const specialChars = '.*+?^${}()|[]\\';
            const escaped = escapeRegex(specialChars);
            const regex = new RegExp(escaped);
            assert.strictEqual(regex.test(specialChars), true);
        });

        it('leaves alphanumeric text unchanged', () => {
            assert.strictEqual(escapeRegex('book123'), 'book123');
        });
    });

    describe('splitIntoSegments()', () => {
        it('splits long text into segments with specified size and overlap', () => {
            const words = Array.from({ length: 25 }, (_, i) => `word${i + 1}`).join(' ');
            const segments = splitIntoSegments(words, 10, 2);

            assert.strictEqual(segments.length, 3);
            assert.strictEqual(segments[0].segmentIndex, 0);
            assert.strictEqual(segments[0].wordCount, 10);
            assert.strictEqual(segments[0].text.split(' ')[0], 'word1');
            assert.strictEqual(segments[0].text.split(' ')[9], 'word10');

            // Overlap check: segment 1 starts at index 8 (10 - 2)
            assert.strictEqual(segments[1].segmentIndex, 1);
            assert.strictEqual(segments[1].text.split(' ')[0], 'word9');
            assert.strictEqual(segments[1].text.split(' ')[1], 'word10');
        });

        it('throws an error if segmentSize is <= 0', () => {
            assert.throws(() => {
                splitIntoSegments('some words', 0, 0);
            }, /segmentSize must be greater than 0/);
        });

        it('throws an error if overlapSize is invalid', () => {
            assert.throws(() => {
                splitIntoSegments('some words', 10, 10);
            }, /overlapSize must be >= 0 and < segmentSize/);

            assert.throws(() => {
                splitIntoSegments('some words', 10, -1);
            }, /overlapSize must be >= 0 and < segmentSize/);
        });

        it('handles single segment shorter than segmentSize', () => {
            const shortText = 'One two three four five';
            const segments = splitIntoSegments(shortText, 50, 5);
            assert.strictEqual(segments.length, 1);
            assert.strictEqual(segments[0].wordCount, 5);
            assert.strictEqual(segments[0].text, shortText);
        });
    });

    describe('getVoice()', () => {
        it('returns default voice when no persona is passed', () => {
            const voice = getVoice();
            assert.strictEqual(voice.id, voiceOptions[DEFAULT_VOICE].id);
        });

        it('finds voice by key name', () => {
            const dave = getVoice('dave');
            assert.strictEqual(dave.name, 'Dave');
            assert.strictEqual(dave.id, voiceOptions.dave.id);
        });

        it('finds voice by voice ID', () => {
            const rachelId = voiceOptions.rachel.id;
            const voice = getVoice(rachelId);
            assert.strictEqual(voice.name, 'Rachel');
            assert.strictEqual(voice.id, rachelId);
        });

        it('falls back to default voice when key does not exist', () => {
            const voice = getVoice('nonexistent_voice_key');
            assert.strictEqual(voice.id, voiceOptions[DEFAULT_VOICE].id);
        });
    });

    describe('formatDuration()', () => {
        it('formats zero seconds', () => {
            assert.strictEqual(formatDuration(0), '0:00');
        });

        it('formats seconds with leading zero', () => {
            assert.strictEqual(formatDuration(5), '0:05');
            assert.strictEqual(formatDuration(59), '0:59');
        });

        it('formats minutes and seconds', () => {
            assert.strictEqual(formatDuration(60), '1:00');
            assert.strictEqual(formatDuration(125), '2:05');
            assert.strictEqual(formatDuration(3600), '60:00');
        });
    });

    describe('serializeData()', () => {
        it('serializes objects and strips dates/functions to JSON equivalents', () => {
            const testDate = new Date('2026-01-01T00:00:00.000Z');
            const source = {
                title: 'Clean Code',
                count: 42,
                createdAt: testDate,
            };

            const serialized = serializeData(source);
            assert.strictEqual(serialized.title, 'Clean Code');
            assert.strictEqual(serialized.count, 42);
            assert.strictEqual(serialized.createdAt, '2026-01-01T00:00:00.000Z');
        });
    });
});
