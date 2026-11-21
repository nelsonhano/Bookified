import { describe, it } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/database/mongoose';

describe('Unit: database/mongoose.ts', () => {
    const originalUri = process.env.MONGODB_URI;

    it('throws an error if MONGODB_URI is not set', async () => {
        delete process.env.MONGODB_URI;
        global.mongooseCache.conn = null;
        global.mongooseCache.promise = null;

        await assert.rejects(
            async () => {
                await connectToDatabase();
            },
            {
                name: 'Error',
                message: 'Please define the MONGODB_URI environment variable',
            }
        );

        if (originalUri) process.env.MONGODB_URI = originalUri;
    });

    it('returns cached connection if already established', async () => {
        process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test-db';
        const fakeConn = { isFakeConnected: true } as unknown as typeof mongoose;
        global.mongooseCache.conn = fakeConn;
        global.mongooseCache.promise = null;

        const result = await connectToDatabase();
        assert.strictEqual(result, fakeConn);

        // Reset
        global.mongooseCache.conn = null;
        if (originalUri) process.env.MONGODB_URI = originalUri;
    });

    it('clears cached promise if connection promise rejects', async () => {
        process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test-db';
        global.mongooseCache.conn = null;
        global.mongooseCache.promise = null;

        const originalConnect = mongoose.connect;
        (mongoose as any).connect = async () => {
            throw new Error('Connection refused by mock');
        };

        try {
            await assert.rejects(
                async () => {
                    await connectToDatabase();
                },
                /Connection refused by mock/
            );

            assert.strictEqual(global.mongooseCache.promise, null);
        } finally {
            mongoose.connect = originalConnect;
            global.mongooseCache.conn = null;
            if (originalUri) process.env.MONGODB_URI = originalUri;
        }
    });
});
