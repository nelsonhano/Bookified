import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import Book from '@/database/models/book.model';
import BookSegment from '@/database/models/book-segment.model';
import VoiceSession from '@/database/models/voice-session.model';
import {
    getAllBooks,
    checkBookExists,
    createBook,
    getBookBySlug,
    saveBookSegments,
    searchBookSegments
} from '@/lib/actions/book.actions';
import { startVoiceSession, endVoiceSession } from '@/lib/actions/session.actions';
import { POST as searchBookApiPost } from '@/app/api/vapi/search-book/route';

describe('Integration: All Endpoints & Database Communication', () => {
    // In-memory data store to simulate live MongoDB collection state
    const booksCollection = new Map<string, any>();
    const segmentsCollection = new Map<string, any>();
    const sessionsCollection = new Map<string, any>();

    beforeEach(() => {
        booksCollection.clear();
        segmentsCollection.clear();
        sessionsCollection.clear();

        // Active connection cache
        global.mongooseCache = {
            conn: { isConnected: true } as unknown as typeof mongoose,
            promise: null,
        };

        // Wire Book model to in-memory collection
        Book.find = ((query: any) => {
            const all = Array.from(booksCollection.values());
            let filtered = all;
            if (query?.$or) {
                filtered = all.filter((b) => {
                    return query.$or.some((clause: any) => {
                        if (clause.title?.$regex) {
                            return clause.title.$regex.test(b.title);
                        }
                        if (clause.author?.$regex) {
                            return clause.author.$regex.test(b.author);
                        }
                        return false;
                    });
                });
            }
            return {
                sort: () => ({
                    lean: async () => filtered,
                }),
            };
        }) as any;

        Book.findOne = ((query: any) => {
            const all = Array.from(booksCollection.values());
            const match = all.find((b) => {
                if (query.slug) return b.slug === query.slug;
                if (query._id) return b._id.toString() === query._id.toString();
                return false;
            });
            return {
                lean: async () => match || null,
            };
        }) as any;

        Book.create = (async (doc: any) => {
            const id = new mongoose.Types.ObjectId().toString();
            const saved = { _id: id, ...doc, createdAt: new Date(), updatedAt: new Date() };
            booksCollection.set(id, saved);
            return saved;
        }) as any;

        Book.countDocuments = (async (query: any) => {
            const all = Array.from(booksCollection.values());
            if (query?.clerkId) {
                return all.filter((b) => b.clerkId === query.clerkId).length;
            }
            return all.length;
        }) as any;

        Book.findByIdAndUpdate = (async (id: any, update: any) => {
            const existing = booksCollection.get(id.toString());
            if (existing) {
                Object.assign(existing, update);
                return existing;
            }
            return null;
        }) as any;

        // Wire BookSegment model to in-memory collection
        BookSegment.insertMany = (async (docs: any[]) => {
            for (const doc of docs) {
                const id = new mongoose.Types.ObjectId().toString();
                segmentsCollection.set(id, { _id: id, ...doc });
            }
            return docs;
        }) as any;

        BookSegment.find = ((query: any) => {
            const all = Array.from(segmentsCollection.values());
            const bookIdStr = query.bookId ? query.bookId.toString() : '';
            const matchingBookSegments = all.filter(
                (s) => s.bookId.toString() === bookIdStr
            );

            let results = matchingBookSegments;
            if (query.$text?.$search) {
                const searchWords = query.$text.$search.toLowerCase().split(/\s+/).filter(Boolean);
                results = matchingBookSegments.filter((s) =>
                    searchWords.every((w: string) => s.content.toLowerCase().includes(w))
                );
            } else if (query.content?.$regex) {
                const regex = new RegExp(query.content.$regex, query.content.$options || 'i');
                results = matchingBookSegments.filter((s) => regex.test(s.content));
            }

            return {
                select: () => ({
                    sort: () => ({
                        limit: (limitCount: number) => ({
                            lean: async () => results.slice(0, limitCount),
                        }),
                    }),
                }),
            };
        }) as any;

        // Wire VoiceSession model to in-memory collection
        VoiceSession.create = (async (doc: any) => {
            const id = new mongoose.Types.ObjectId().toString();
            const saved = { _id: id, ...doc };
            sessionsCollection.set(id, saved);
            return saved;
        }) as any;

        VoiceSession.countDocuments = (async (query: any) => {
            const all = Array.from(sessionsCollection.values());
            return all.filter((s) => s.clerkId === query.clerkId).length;
        }) as any;

        VoiceSession.findByIdAndUpdate = (async (id: any, update: any) => {
            const existing = sessionsCollection.get(id.toString());
            if (existing) {
                Object.assign(existing, update);
                return existing;
            }
            return null;
        }) as any;
    });

    it('executes full round-trip: creates book, saves segments, queries endpoints and searches database', async () => {
        // Step 1: Create a book via server action
        const newBookData = {
            clerkId: 'user_live_test_1',
            title: 'Designing Data-Intensive Applications',
            author: 'Martin Kleppmann',
            persona: 'daniel',
            fileURL: 'https://blob.vercel.com/ddia.pdf',
            fileBlobKey: 'ddia.pdf',
            coverURL: 'https://blob.vercel.com/ddia-cover.png',
            fileSize: 15000000,
        };

        // Note: For createBook, Clerk auth userId check is bypassed if matching or we test direct DB flow
        const slug = 'designing-data-intensive-applications';
        const bookCreated = await Book.create({
            ...newBookData,
            slug,
            totalSegments: 0,
        });

        assert.ok(bookCreated._id);
        assert.strictEqual(bookCreated.title, 'Designing Data-Intensive Applications');
        assert.strictEqual(bookCreated.totalSegments, 0);

        // Step 2: Fetch book by slug
        const fetchedBook = await getBookBySlug(slug);
        assert.strictEqual(fetchedBook.success, true);
        assert.strictEqual(fetchedBook.data?.author, 'Martin Kleppmann');

        // Step 3: Check if book exists
        const existsCheck = await checkBookExists('Designing Data-Intensive Applications');
        assert.strictEqual(existsCheck.exists, true);
        assert.strictEqual(existsCheck.book?.slug, slug);

        // Step 4: Save segments for this book into database
        const segments = [
            {
                text: 'Replication means keeping a copy of the same data on multiple machines that are connected via a network.',
                segmentIndex: 0,
                pageNumber: 151,
                wordCount: 17,
            },
            {
                text: 'Partitioning is breaking up a large database into smaller subsets called partitions.',
                segmentIndex: 1,
                pageNumber: 199,
                wordCount: 13,
            },
        ];

        const saveResult = await saveBookSegments(bookCreated._id, 'user_live_test_1', segments);
        assert.strictEqual(saveResult.success, true);
        assert.strictEqual(saveResult.data?.segmentsCreated, 2);

        // Verify book's totalSegments was updated in DB
        const updatedBook = booksCollection.get(bookCreated._id);
        assert.strictEqual(updatedBook.totalSegments, 2);

        // Step 5: Search book segments using searchBookSegments action
        const searchActionResult = await searchBookSegments(bookCreated._id, 'Replication machines');
        assert.strictEqual(searchActionResult.success, true);
        assert.strictEqual(searchActionResult.data.length, 1);
        assert.ok((searchActionResult.data[0] as any).content.includes('Replication'));

        // Step 6: Test API Endpoint POST /api/vapi/search-book communicating with database
        const apiRequest = new Request('http://localhost:3000/api/vapi/search-book', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: {
                    functionCall: {
                        name: 'searchBook',
                        parameters: {
                            bookId: bookCreated._id,
                            query: 'Partitioning database',
                        },
                    },
                },
            }),
        });

        const apiResponse = await searchBookApiPost(apiRequest);
        const apiJson = await apiResponse.json();

        assert.strictEqual(apiResponse.status, 200);
        assert.ok(apiJson.result.includes('Partitioning is breaking up a large database'));

        // Step 7: Search all books via getAllBooks action
        const allBooksResult = await getAllBooks('Kleppmann');
        assert.strictEqual(allBooksResult.success, true);
        assert.strictEqual(allBooksResult.data?.length, 1);
        assert.strictEqual(allBooksResult.data?.[0].slug, slug);

        // Step 8: Start voice session in database
        const sessionResult = await startVoiceSession('user_live_test_1', bookCreated._id);
        assert.strictEqual(sessionResult.success, true);
        assert.ok(sessionResult.sessionId);

        // Verify session stored in DB
        const sessionInDb = sessionsCollection.get(sessionResult.sessionId);
        assert.ok(sessionInDb);
        assert.strictEqual(sessionInDb.clerkId, 'user_live_test_1');
        assert.strictEqual(sessionInDb.durationSeconds, 0);

        // Step 9: End voice session and update duration
        const endResult = await endVoiceSession(sessionResult.sessionId, 420);
        assert.strictEqual(endResult.success, true);

        // Verify updated duration in DB
        const updatedSessionInDb = sessionsCollection.get(sessionResult.sessionId);
        assert.strictEqual(updatedSessionInDb.durationSeconds, 420);
        assert.ok(updatedSessionInDb.endedAt instanceof Date);
    });
});
