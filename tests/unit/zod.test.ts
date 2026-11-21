import { describe, it } from 'node:test';
import assert from 'node:assert';
import { UploadSchema } from '@/lib/zod';
import { MAX_FILE_SIZE, MAX_IMAGE_SIZE } from '@/lib/constants';

// Helper mock File for Node.js environment
function createMockFile(name: string, size: number, type: string): File {
    const buffer = new Uint8Array(Math.min(size, 1024));
    const file = new File([buffer], name, { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
}

describe('Unit: lib/zod.ts UploadSchema', () => {
    it('validates a correct form submission with PDF and cover image', () => {
        const validData = {
            title: 'Clean Code',
            author: 'Robert C. Martin',
            persona: 'dave',
            pdfFile: createMockFile('book.pdf', 1024 * 1024, 'application/pdf'),
            coverImage: createMockFile('cover.png', 500 * 1024, 'image/png'),
        };

        const result = UploadSchema.safeParse(validData);
        assert.strictEqual(result.success, true);
    });

    it('validates submission without optional cover image', () => {
        const validData = {
            title: 'Refactoring',
            author: 'Martin Fowler',
            persona: 'rachel',
            pdfFile: createMockFile('refactoring.pdf', 2 * 1024 * 1024, 'application/pdf'),
        };

        const result = UploadSchema.safeParse(validData);
        assert.strictEqual(result.success, true);
    });

    it('fails when title is empty', () => {
        const invalidData = {
            title: '',
            author: 'Some Author',
            persona: 'dave',
            pdfFile: createMockFile('book.pdf', 1024, 'application/pdf'),
        };

        const result = UploadSchema.safeParse(invalidData);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            const issues = result.error.issues;
            assert.ok(issues.some((i) => i.path.includes('title')));
        }
    });

    it('fails when author is too long (> 100 characters)', () => {
        const invalidData = {
            title: 'Valid Title',
            author: 'A'.repeat(101),
            persona: 'dave',
            pdfFile: createMockFile('book.pdf', 1024, 'application/pdf'),
        };

        const result = UploadSchema.safeParse(invalidData);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            assert.ok(result.error.issues.some((i) => i.path.includes('author')));
        }
    });

    it('fails when persona is empty', () => {
        const invalidData = {
            title: 'Valid Title',
            author: 'Valid Author',
            persona: '',
            pdfFile: createMockFile('book.pdf', 1024, 'application/pdf'),
        };

        const result = UploadSchema.safeParse(invalidData);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            assert.ok(result.error.issues.some((i) => i.path.includes('persona')));
        }
    });

    it('fails when pdfFile is not a PDF mime type', () => {
        const invalidData = {
            title: 'Valid Title',
            author: 'Valid Author',
            persona: 'rachel',
            pdfFile: createMockFile('book.docx', 1024, 'application/msword'),
        };

        const result = UploadSchema.safeParse(invalidData);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            assert.ok(result.error.issues.some((i) => i.path.includes('pdfFile')));
        }
    });

    it('fails when pdfFile exceeds MAX_FILE_SIZE (50MB)', () => {
        const invalidData = {
            title: 'Valid Title',
            author: 'Valid Author',
            persona: 'rachel',
            pdfFile: createMockFile('huge.pdf', MAX_FILE_SIZE + 1024, 'application/pdf'),
        };

        const result = UploadSchema.safeParse(invalidData);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            assert.ok(result.error.issues.some((i) => i.message.includes('50MB')));
        }
    });

    it('fails when coverImage has invalid format or exceeds MAX_IMAGE_SIZE (10MB)', () => {
        const invalidFormat = {
            title: 'Valid Title',
            author: 'Valid Author',
            persona: 'rachel',
            pdfFile: createMockFile('book.pdf', 1024, 'application/pdf'),
            coverImage: createMockFile('cover.gif', 1024, 'image/gif'),
        };

        const result1 = UploadSchema.safeParse(invalidFormat);
        assert.strictEqual(result1.success, false);

        const oversizedImage = {
            title: 'Valid Title',
            author: 'Valid Author',
            persona: 'rachel',
            pdfFile: createMockFile('book.pdf', 1024, 'application/pdf'),
            coverImage: createMockFile('cover.png', MAX_IMAGE_SIZE + 1024, 'image/png'),
        };

        const result2 = UploadSchema.safeParse(oversizedImage);
        assert.strictEqual(result2.success, false);
    });
});
