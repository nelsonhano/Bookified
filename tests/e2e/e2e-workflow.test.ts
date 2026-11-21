import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import Book from '@/database/models/book.model';
import BookSegment from '@/database/models/book-segment.model';
import VoiceSession from '@/database/models/voice-session.model';
import {
    getAllBooks,
    checkBookExists,
    getBookBySlug,
    saveBookSegments,
    searchBookSegments,
} from '@/lib/actions/book.actions';
import { startVoiceSession, endVoiceSession } from '@/lib/actions/session.actions';
import { POST as searchBookRoute } from '@/app/api/vapi/search-book/route';
import { UploadSchema } from '@/lib/zod';
import { generateSlug, splitIntoSegments, getVoice, formatDuration } from '@/lib/utils';
import { PLANS, PLAN_LIMITS } from '@/lib/subscription-constants';

function createMockFile(name: string, size: number, type: string): File {
    const buffer = new Uint8Array(Math.min(size, 1024));
    const file = new File([buffer], name, { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
}

describe('End-to-End: Complete User Journey from Upload to AI Voice Conversation', () => {
    const dbBooks = new Map<string, any>();
    const dbSegments = new Map<string, any>();
    const dbSessions = new Map<string, any>();

    beforeEach(() => {
        dbBooks.clear();
        dbSegments.clear();
        dbSessions.clear();

        global.mongooseCache = {
            conn: { isConnected: true } as unknown as typeof mongoose,
            promise: null,
        };

        // Wire Model queries to in-memory collections
        Book.find = ((query: any) => {
            const all = Array.from(dbBooks.values());
            let filtered = all;
            if (query?.$or) {
                filtered = all.filter((b) =>
                    query.$or.some(
                        (clause: any) =>
                            clause.title?.$regex?.test(b.title) ||
                            clause.author?.$regex?.test(b.author)
                    )
                );
            }
            return {
                sort: () => ({
                    lean: async () => filtered,
                }),
            };
        }) as any;

        Book.findOne = ((query: any) => {
            const all = Array.from(dbBooks.values());
            const found = all.find((b) => b.slug === query.slug || b._id === query._id);
            return {
                lean: async () => found || null,
            };
        }) as any;

        Book.create = (async (data: any) => {
            const id = new mongoose.Types.ObjectId().toString();
            const doc = { _id: id, ...data, createdAt: new Date() };
            dbBooks.set(id, doc);
            return doc;
        }) as any;

        Book.findByIdAndUpdate = (async (id: any, update: any) => {
            const doc = dbBooks.get(id.toString());
            if (doc) Object.assign(doc, update);
            return doc;
        }) as any;

        BookSegment.insertMany = (async (segments: any[]) => {
            for (const s of segments) {
                const id = new mongoose.Types.ObjectId().toString();
                dbSegments.set(id, { _id: id, ...s });
            }
            return segments;
        }) as any;

        BookSegment.find = ((query: any) => {
            const all = Array.from(dbSegments.values());
            const bookIdStr = query.bookId ? query.bookId.toString() : '';
            const bookSegments = all.filter((s) => s.bookId.toString() === bookIdStr);

            let matching = bookSegments;
            if (query.$text?.$search) {
                const words = query.$text.$search.toLowerCase().split(/\s+/).filter(Boolean);
                matching = bookSegments.filter((s) =>
                    words.some((w: string) => s.content.toLowerCase().includes(w))
                );
            } else if (query.content?.$regex) {
                const regex = new RegExp(query.content.$regex, query.content.$options || 'i');
                matching = bookSegments.filter((s) => regex.test(s.content));
            }

            return {
                select: () => ({
                    sort: () => ({
                        limit: (n: number) => ({
                            lean: async () => matching.slice(0, n),
                        }),
                    }),
                }),
            };
        }) as any;

        VoiceSession.create = (async (data: any) => {
            const id = new mongoose.Types.ObjectId().toString();
            const doc = { _id: id, ...data };
            dbSessions.set(id, doc);
            return doc;
        }) as any;

        VoiceSession.countDocuments = (async (query: any) => {
            const all = Array.from(dbSessions.values());
            return all.filter((s) => s.clerkId === query.clerkId).length;
        }) as any;

        VoiceSession.findByIdAndUpdate = (async (id: any, update: any) => {
            const doc = dbSessions.get(id.toString());
            if (doc) Object.assign(doc, update);
            return doc;
        }) as any;
    });

    it('successfully processes full end-to-end lifecycle', async () => {
        const userId = 'clerk_user_pro_999';

        // -------------------------------------------------------------------
        // STAGE 1: Check initial library (Empty state)
        // -------------------------------------------------------------------
        const initialLibrary = await getAllBooks();
        assert.strictEqual(initialLibrary.success, true);
        assert.strictEqual(initialLibrary.data?.length, 0);

        // -------------------------------------------------------------------
        // STAGE 2: Client Form Submission & Validation (/books/new)
        // -------------------------------------------------------------------
        const bookRawForm = {
            title: 'Refactoring: Improving the Design of Existing Code',
            author: 'Martin Fowler',
            persona: 'daniel',
            pdfFile: createMockFile('refactoring.pdf', 8 * 1024 * 1024, 'application/pdf'),
            coverImage: createMockFile('cover.png', 512 * 1024, 'image/png'),
        };

        const formValidation = UploadSchema.safeParse(bookRawForm);
        assert.strictEqual(formValidation.success, true);

        // Verify title does not already exist
        const slug = generateSlug(bookRawForm.title);
        assert.strictEqual(slug, 'refactoring-improving-the-design-of-existing-code');

        const existenceCheck = await checkBookExists(bookRawForm.title);
        assert.strictEqual(existenceCheck.exists, false);

        // -------------------------------------------------------------------
        // STAGE 3: Document Parsing, Book Creation & Segment Ingestion
        // -------------------------------------------------------------------
        // Simulated parsed PDF content
        const sampleExtractedText = `
            Refactoring is a disciplined technique for restructuring an existing body of code,
            altering its internal structure without changing its external behavior.
            Its heart is a series of small behavior-preserving transformations.
            Each transformation (called a refactoring) does little, but a sequence of these
            transformations produces a significant restructuring.
        `.trim();

        const segments = splitIntoSegments(sampleExtractedText, 20, 5);
        assert.ok(segments.length > 0);

        // Create Book Record
        const createdBook = await Book.create({
            clerkId: userId,
            title: bookRawForm.title,
            slug,
            author: bookRawForm.author,
            persona: bookRawForm.persona,
            fileURL: 'https://blob.vercel.com/refactoring.pdf',
            fileBlobKey: 'refactoring.pdf',
            coverURL: 'https://blob.vercel.com/cover.png',
            fileSize: bookRawForm.pdfFile.size,
            totalSegments: 0,
        });

        assert.ok(createdBook._id);

        // Ingest Segments into Database
        const saveSegResult = await saveBookSegments(createdBook._id, userId, segments);
        assert.strictEqual(saveSegResult.success, true);
        assert.strictEqual(saveSegResult.data?.segmentsCreated, segments.length);

        // Verify book now has updated segment count
        const bookInDb = dbBooks.get(createdBook._id);
        assert.strictEqual(bookInDb.totalSegments, segments.length);

        // -------------------------------------------------------------------
        // STAGE 4: Library Page with Search (/ & search params)
        // -------------------------------------------------------------------
        const libraryAfterUpload = await getAllBooks('Fowler');
        assert.strictEqual(libraryAfterUpload.success, true);
        assert.strictEqual(libraryAfterUpload.data?.length, 1);
        assert.strictEqual(libraryAfterUpload.data?.[0].title, bookRawForm.title);

        // -------------------------------------------------------------------
        // STAGE 5: Book View & Voice Configuration (/books/[slug])
        // -------------------------------------------------------------------
        const bookPageData = await getBookBySlug(slug);
        assert.strictEqual(bookPageData.success, true);
        assert.strictEqual(bookPageData.data?.slug, slug);

        // Voice selection verification
        const selectedVoice = getVoice(bookPageData.data?.persona);
        assert.strictEqual(selectedVoice.name, 'Daniel');

        // -------------------------------------------------------------------
        // STAGE 6: Voice Session Lifecycle & Limits Tracking
        // -------------------------------------------------------------------
        const sessionStart = await startVoiceSession(userId, createdBook._id);
        assert.strictEqual(sessionStart.success, true);
        assert.ok(sessionStart.sessionId);

        // -------------------------------------------------------------------
        // STAGE 7: Conversational AI Tool Call (Vapi → App Webhook → MongoDB)
        // -------------------------------------------------------------------
        const vapiToolRequest = new Request('http://localhost:3000/api/vapi/search-book', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: {
                    functionCall: {
                        name: 'searchBook',
                        parameters: {
                            bookId: createdBook._id,
                            query: 'restructuring code',
                        },
                    },
                },
            }),
        });

        const vapiToolResponse = await searchBookRoute(vapiToolRequest);
        const vapiToolJson = await vapiToolResponse.json();

        assert.strictEqual(vapiToolResponse.status, 200);
        assert.ok(vapiToolJson.result.includes('restructuring an existing body of code'));

        // -------------------------------------------------------------------
        // STAGE 8: Complete Session & Record Duration
        // -------------------------------------------------------------------
        const callDurationSeconds = 275; // 4 minutes 35 seconds
        const sessionEnd = await endVoiceSession(sessionStart.sessionId, callDurationSeconds);
        assert.strictEqual(sessionEnd.success, true);

        // Verify session persistence in database
        const finishedSession = dbSessions.get(sessionStart.sessionId);
        assert.strictEqual(finishedSession.durationSeconds, 275);
        assert.strictEqual(formatDuration(finishedSession.durationSeconds), '4:35');
        assert.ok(finishedSession.endedAt instanceof Date);
    });
});
