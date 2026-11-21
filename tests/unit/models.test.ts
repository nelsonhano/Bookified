import { describe, it } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import Book from '@/database/models/book.model';
import BookSegment from '@/database/models/book-segment.model';
import VoiceSession from '@/database/models/voice-session.model';

describe('Unit: Database Models Schema Validation', () => {
    describe('Book Model Schema', () => {
        it('validates a correct Book document structure', () => {
            const bookDoc = new Book({
                clerkId: 'user_123',
                title: 'Clean Code',
                slug: 'clean-code',
                author: 'Robert C. Martin',
                fileURL: 'https://blob.vercel.com/book.pdf',
                fileBlobKey: 'book.pdf',
                fileSize: 1048576,
            });

            const error = bookDoc.validateSync();
            assert.strictEqual(error, undefined);
            assert.strictEqual(bookDoc.totalSegments, 0);
            assert.strictEqual(bookDoc.slug, 'clean-code');
        });

        it('fails validation when required Book fields are missing', () => {
            const bookDoc = new Book({});
            const error = bookDoc.validateSync();
            assert.ok(error);
            assert.ok(error.errors.clerkId);
            assert.ok(error.errors.title);
            assert.ok(error.errors.slug);
            assert.ok(error.errors.author);
            assert.ok(error.errors.fileURL);
            assert.ok(error.errors.fileBlobKey);
            assert.ok(error.errors.fileSize);
        });
    });

    describe('BookSegment Model Schema', () => {
        it('validates a correct BookSegment document structure', () => {
            const segmentDoc = new BookSegment({
                clerkId: 'user_123',
                bookId: new mongoose.Types.ObjectId(),
                content: 'Sample text chunk from page 1',
                segmentIndex: 0,
                pageNumber: 1,
                wordCount: 6,
            });

            const error = segmentDoc.validateSync();
            assert.strictEqual(error, undefined);
        });

        it('fails validation when required segment fields are missing', () => {
            const segmentDoc = new BookSegment({});
            const error = segmentDoc.validateSync();
            assert.ok(error);
            assert.ok(error.errors.clerkId);
            assert.ok(error.errors.bookId);
            assert.ok(error.errors.content);
            assert.ok(error.errors.segmentIndex);
            assert.ok(error.errors.wordCount);
        });
    });

    describe('VoiceSession Model Schema', () => {
        it('validates a correct VoiceSession document structure', () => {
            const sessionDoc = new VoiceSession({
                clerkId: 'user_123',
                bookId: new mongoose.Types.ObjectId(),
                billingPeriodStart: new Date(),
            });

            const error = sessionDoc.validateSync();
            assert.strictEqual(error, undefined);
            assert.strictEqual(sessionDoc.durationSeconds, 0);
            assert.ok(sessionDoc.startedAt instanceof Date);
        });

        it('fails validation when required session fields are missing', () => {
            const sessionDoc = new VoiceSession({});
            const error = sessionDoc.validateSync();
            assert.ok(error);
            assert.ok(error.errors.clerkId);
            assert.ok(error.errors.bookId);
            assert.ok(error.errors.billingPeriodStart);
        });
    });
});
