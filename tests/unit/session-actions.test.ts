import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import VoiceSession from '@/database/models/voice-session.model';
import { startVoiceSession, endVoiceSession } from '@/lib/actions/session.actions';

describe('Unit: lib/actions/session.actions.ts', () => {
    beforeEach(() => {
        global.mongooseCache = {
            conn: { isConnected: true } as unknown as typeof mongoose,
            promise: null,
        };
    });

    describe('startVoiceSession()', () => {
        it('starts a voice session when user is within limits', async () => {
            const originalCount = VoiceSession.countDocuments;
            const originalCreate = VoiceSession.create;

            VoiceSession.countDocuments = (async () => 0) as any;
            VoiceSession.create = (async (data: any) => ({
                _id: 'session_abc_123',
                ...data,
            })) as any;

            try {
                const res = await startVoiceSession('user_123', 'book_456');
                assert.strictEqual(res.success, true);
                assert.strictEqual(res.sessionId, 'session_abc_123');
                assert.ok(res.maxDurationMinutes);
            } finally {
                VoiceSession.countDocuments = originalCount;
                VoiceSession.create = originalCreate;
            }
        });

        it('blocks session creation and returns billing error when monthly limit is reached', async () => {
            const originalCount = VoiceSession.countDocuments;
            // Return high count that exceeds free plan limit (5)
            VoiceSession.countDocuments = (async () => 10) as any;

            try {
                const res = await startVoiceSession('user_free', 'book_456');
                assert.strictEqual(res.success, false);
                assert.strictEqual(res.isBillingError, true);
                assert.ok(res.error?.includes('monthly session limit'));
            } finally {
                VoiceSession.countDocuments = originalCount;
            }
        });

        it('handles exceptions and returns error message', async () => {
            const originalCount = VoiceSession.countDocuments;
            VoiceSession.countDocuments = (() => {
                throw new Error('Database connection failed');
            }) as any;

            try {
                const res = await startVoiceSession('user_123', 'book_456');
                assert.strictEqual(res.success, false);
                assert.ok(res.error?.includes('Failed to start voice session'));
            } finally {
                VoiceSession.countDocuments = originalCount;
            }
        });
    });

    describe('endVoiceSession()', () => {
        it('updates session duration and endedAt timestamp', async () => {
            let updatedSessionId: string | null = null;
            let updatedData: any = null;

            const originalFindByIdAndUpdate = VoiceSession.findByIdAndUpdate;
            VoiceSession.findByIdAndUpdate = (async (id: any, update: any) => {
                updatedSessionId = id;
                updatedData = update;
                return { _id: id, ...update };
            }) as any;

            try {
                const res = await endVoiceSession('session_123', 185);
                assert.strictEqual(res.success, true);
                assert.strictEqual(updatedSessionId, 'session_123');
                assert.strictEqual(updatedData.durationSeconds, 185);
                assert.ok(updatedData.endedAt instanceof Date);
            } finally {
                VoiceSession.findByIdAndUpdate = originalFindByIdAndUpdate;
            }
        });

        it('returns error if voice session is not found in database', async () => {
            const originalFindByIdAndUpdate = VoiceSession.findByIdAndUpdate;
            VoiceSession.findByIdAndUpdate = (async () => null) as any;

            try {
                const res = await endVoiceSession('session_unknown', 60);
                assert.strictEqual(res.success, false);
                assert.strictEqual(res.error, 'Voice session not found.');
            } finally {
                VoiceSession.findByIdAndUpdate = originalFindByIdAndUpdate;
            }
        });

        it('catches database update error and returns failure message', async () => {
            const originalFindByIdAndUpdate = VoiceSession.findByIdAndUpdate;
            VoiceSession.findByIdAndUpdate = (() => {
                throw new Error('Update write conflict');
            }) as any;

            try {
                const res = await endVoiceSession('session_123', 60);
                assert.strictEqual(res.success, false);
                assert.ok(res.error?.includes('Failed to end voice session'));
            } finally {
                VoiceSession.findByIdAndUpdate = originalFindByIdAndUpdate;
            }
        });
    });
});
