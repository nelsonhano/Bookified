import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import Book from '@/database/models/book.model';
import BookSegment from '@/database/models/book-segment.model';
import {
    getAllBooks,
    checkBookExists,
    createBook,
    getBookBySlug,
    saveBookSegments,
    searchBookSegments
} from '@/lib/actions/book.actions';

describe('Unit: lib/actions/book.actions.ts', () => {
    beforeEach(() => {
        // Ensure mock connection is active so connectToDatabase doesn't block
        global.mongooseCache = {
            conn: { isConnected: true } as unknown as typeof mongoose,
            promise: null,
        };
    });

    describe('getAllBooks()', () => {
        it('queries all books sorted by createdAt descending when no search query provided', async () => {
            const mockBooks = [
                { _id: '1', title: 'Clean Code', author: 'Robert Martin', slug: 'clean-code' },
                { _id: '2', title: 'Atomic Habits', author: 'James Clear', slug: 'atomic-habits' }
            ];

            const originalFind = Book.find;
            Book.find = ((query: any) => {
                assert.deepStrictEqual(query, {});
                return {
                    sort: (sortObj: any) => {
                        assert.deepStrictEqual(sortObj, { createdAt: -1 });
                        return {
                            lean: async () => mockBooks,
                        };
                    },
                };
            }) as any;

            try {
                const res = await getAllBooks();
                assert.strictEqual(res.success, true);
                assert.deepStrictEqual(res.data, mockBooks);
            } finally {
                Book.find = originalFind;
            }
        });

        it('filters by title and author regex when search query is provided', async () => {
            let capturedQuery: any = null;
            const originalFind = Book.find;
            Book.find = ((query: any) => {
                capturedQuery = query;
                return {
                    sort: () => ({
                        lean: async () => [{ _id: '1', title: 'Clean Code' }],
                    }),
                };
            }) as any;

            try {
                const res = await getAllBooks('Clean');
                assert.strictEqual(res.success, true);
                assert.ok(capturedQuery.$or);
                assert.strictEqual(capturedQuery.$or.length, 2);
            } finally {
                Book.find = originalFind;
            }
        });

        it('handles database error and returns success false', async () => {
            const originalFind = Book.find;
            Book.find = (() => {
                throw new Error('Database down');
            }) as any;

            try {
                const res = await getAllBooks();
                assert.strictEqual(res.success, false);
                assert.ok(res.error);
            } finally {
                Book.find = originalFind;
            }
        });
    });

    describe('checkBookExists()', () => {
        it('returns exists true when book slug is found in DB', async () => {
            const originalFindOne = Book.findOne;
            Book.findOne = ((query: any) => {
                assert.strictEqual(query.slug, 'clean-code');
                return {
                    lean: async () => ({ _id: '123', title: 'Clean Code', slug: 'clean-code' }),
                };
            }) as any;

            try {
                const res = await checkBookExists('Clean Code.pdf');
                assert.strictEqual(res.exists, true);
                assert.strictEqual(res.book?.slug, 'clean-code');
            } finally {
                Book.findOne = originalFindOne;
            }
        });

        it('returns exists false when book slug is not found', async () => {
            const originalFindOne = Book.findOne;
            Book.findOne = (() => ({
                lean: async () => null,
            })) as any;

            try {
                const res = await checkBookExists('Nonexistent Book');
                assert.strictEqual(res.exists, false);
            } finally {
                Book.findOne = originalFindOne;
            }
        });
    });

    describe('getBookBySlug()', () => {
        it('returns book data when found', async () => {
            const originalFindOne = Book.findOne;
            Book.findOne = ((query: any) => {
                assert.strictEqual(query.slug, 'atomic-habits');
                return {
                    lean: async () => ({ _id: 'abc', title: 'Atomic Habits', slug: 'atomic-habits' }),
                };
            }) as any;

            try {
                const res = await getBookBySlug('atomic-habits');
                assert.strictEqual(res.success, true);
                assert.strictEqual(res.data?.title, 'Atomic Habits');
            } finally {
                Book.findOne = originalFindOne;
            }
        });

        it('returns error when book is not found', async () => {
            const originalFindOne = Book.findOne;
            Book.findOne = (() => ({
                lean: async () => null,
            })) as any;

            try {
                const res = await getBookBySlug('unknown-slug');
                assert.strictEqual(res.success, false);
                assert.strictEqual(res.error, 'Book not found');
            } finally {
                Book.findOne = originalFindOne;
            }
        });
    });

    describe('saveBookSegments()', () => {
        it('inserts all segments and updates the totalSegments on the book document', async () => {
            let insertedDocs: any[] = [];
            let updatedBookId: string | null = null;
            let updatedFields: any = null;

            const originalInsertMany = BookSegment.insertMany;
            const originalFindByIdAndUpdate = Book.findByIdAndUpdate;

            BookSegment.insertMany = (async (docs: any[]) => {
                insertedDocs = docs;
                return docs;
            }) as any;

            Book.findByIdAndUpdate = (async (id: any, update: any) => {
                updatedBookId = id;
                updatedFields = update;
                return { _id: id };
            }) as any;

            try {
                const segments = [
                    { text: 'Chapter 1 text', segmentIndex: 0, pageNumber: 1, wordCount: 3 },
                    { text: 'Chapter 2 text', segmentIndex: 1, pageNumber: 2, wordCount: 3 },
                ];

                const res = await saveBookSegments('book_123', 'user_clerk', segments);
                assert.strictEqual(res.success, true);
                assert.strictEqual(res.data?.segmentsCreated, 2);
                assert.strictEqual(insertedDocs.length, 2);
                assert.strictEqual(insertedDocs[0].content, 'Chapter 1 text');
                assert.strictEqual(updatedBookId, 'book_123');
                assert.deepStrictEqual(updatedFields, { totalSegments: 2 });
            } finally {
                BookSegment.insertMany = originalInsertMany;
                Book.findByIdAndUpdate = originalFindByIdAndUpdate;
            }
        });
    });

    describe('searchBookSegments()', () => {
        it('rejects invalid bookId immediately', async () => {
            const res = await searchBookSegments('not-a-valid-object-id', 'query');
            assert.strictEqual(res.success, false);
            assert.strictEqual(res.error, 'Invalid bookId format');
            assert.deepStrictEqual(res.data, []);
        });

        it('returns empty results for empty or whitespace query', async () => {
            const validId = new mongoose.Types.ObjectId().toString();
            const res = await searchBookSegments(validId, '   ');
            assert.strictEqual(res.success, true);
            assert.deepStrictEqual(res.data, []);
        });

        it('searches segments using regex fallback when text search is empty', async () => {
            const validId = new mongoose.Types.ObjectId().toString();
            const originalFind = BookSegment.find;

            let callCount = 0;
            BookSegment.find = ((query: any) => {
                callCount++;
                if (callCount === 1) {
                    // First call: $text search fails or returns empty
                    return {
                        select: () => ({
                            sort: () => ({
                                limit: () => ({
                                    lean: async () => [],
                                }),
                            }),
                        }),
                    };
                }
                // Second call: regex fallback
                return {
                    select: () => ({
                        sort: () => ({
                            limit: () => ({
                                lean: async () => [
                                    { _id: 'seg_1', content: 'Discussion on architecture and design' }
                                ],
                            }),
                        }),
                    }),
                };
            }) as any;

            try {
                const res = await searchBookSegments(validId, 'architecture design');
                assert.strictEqual(res.success, true);
                assert.strictEqual(res.data.length, 1);
                assert.ok((res.data[0] as any).content.includes('architecture'));
            } finally {
                BookSegment.find = originalFind;
            }
        });
    });
});
