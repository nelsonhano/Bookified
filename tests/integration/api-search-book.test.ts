import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import BookSegment from '@/database/models/book-segment.model';
import { GET, POST } from '@/app/api/vapi/search-book/route';

describe('Integration: /api/vapi/search-book Endpoint', () => {
    beforeEach(() => {
        global.mongooseCache = {
            conn: { isConnected: true } as unknown as typeof mongoose,
            promise: null,
        };
    });

    describe('GET /api/vapi/search-book', () => {
        it('returns status ok for health check', async () => {
            const response = await GET();
            const data = await response.json();

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(data, { status: 'ok' });
        });
    });

    describe('POST /api/vapi/search-book with functionCall', () => {
        it('returns combined text from database when matching segments exist', async () => {
            const validObjectId = new mongoose.Types.ObjectId().toString();

            // Mock MongoDB find query to simulate finding segments in DB
            const originalFind = BookSegment.find;
            BookSegment.find = (() => ({
                select: () => ({
                    sort: () => ({
                        limit: () => ({
                            lean: async () => [
                                { content: 'First segment explaining clean architecture principles.' },
                                { content: 'Second segment on dependency inversion.' },
                            ],
                        }),
                    }),
                }),
            })) as any;

            try {
                const request = new Request('http://localhost:3000/api/vapi/search-book', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: {
                            functionCall: {
                                name: 'searchBook',
                                parameters: JSON.stringify({
                                    bookId: validObjectId,
                                    query: 'architecture principles',
                                }),
                            },
                        },
                    }),
                });

                const response = await POST(request);
                const data = await response.json();

                assert.strictEqual(response.status, 200);
                assert.ok(data.result);
                assert.ok(data.result.includes('First segment explaining clean architecture'));
                assert.ok(data.result.includes('Second segment on dependency inversion'));
            } finally {
                BookSegment.find = originalFind;
            }
        });

        it('returns no information found message when DB returns no segments', async () => {
            const validObjectId = new mongoose.Types.ObjectId().toString();

            const originalFind = BookSegment.find;
            BookSegment.find = (() => ({
                select: () => ({
                    sort: () => ({
                        limit: () => ({
                            lean: async () => [],
                        }),
                    }),
                }),
            })) as any;

            try {
                const request = new Request('http://localhost:3000/api/vapi/search-book', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: {
                            functionCall: {
                                name: 'searchBook',
                                parameters: {
                                    bookId: validObjectId,
                                    query: 'quantum computing',
                                },
                            },
                        },
                    }),
                });

                const response = await POST(request);
                const data = await response.json();

                assert.strictEqual(response.status, 200);
                assert.strictEqual(data.result, 'No information found about this topic in the book.');
            } finally {
                BookSegment.find = originalFind;
            }
        });

        it('returns missing bookId or query when parameters are incomplete', async () => {
            const request = new Request('http://localhost:3000/api/vapi/search-book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: {
                        functionCall: {
                            name: 'searchBook',
                            parameters: { bookId: null, query: '' },
                        },
                    },
                }),
            });

            const response = await POST(request);
            const data = await response.json();
            assert.strictEqual(data.result, 'Missing bookId or query');
        });
    });

    describe('POST /api/vapi/search-book with toolCallList (Vapi V2)', () => {
        it('processes multiple tool calls and returns results with toolCallId', async () => {
            const validObjectId = new mongoose.Types.ObjectId().toString();

            const originalFind = BookSegment.find;
            BookSegment.find = (() => ({
                select: () => ({
                    sort: () => ({
                        limit: () => ({
                            lean: async () => [
                                { content: 'Habits are the compound interest of self-improvement.' }
                            ],
                        }),
                    }),
                }),
            })) as any;

            try {
                const request = new Request('http://localhost:3000/api/vapi/search-book', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: {
                            toolCallList: [
                                {
                                    id: 'call_1',
                                    function: {
                                        name: 'searchBook',
                                        arguments: {
                                            bookId: validObjectId,
                                            query: 'compound habits',
                                        },
                                    },
                                },
                                {
                                    id: 'call_2',
                                    function: {
                                        name: 'unknownAction',
                                        arguments: {},
                                    },
                                },
                            ],
                        },
                    }),
                });

                const response = await POST(request);
                const data = await response.json();

                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(data.results));
                assert.strictEqual(data.results.length, 2);

                assert.strictEqual(data.results[0].toolCallId, 'call_1');
                assert.ok(data.results[0].result.includes('Habits are the compound interest'));

                assert.strictEqual(data.results[1].toolCallId, 'call_2');
                assert.strictEqual(data.results[1].result, 'Unknown function: unknownAction');
            } finally {
                BookSegment.find = originalFind;
            }
        });

        it('returns message when toolCallList is empty', async () => {
            const request = new Request('http://localhost:3000/api/vapi/search-book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: {
                        toolCallList: [],
                    },
                }),
            });

            const response = await POST(request);
            const data = await response.json();
            assert.deepStrictEqual(data, {
                results: [{ result: 'No tool calls found' }],
            });
        });
    });
});
