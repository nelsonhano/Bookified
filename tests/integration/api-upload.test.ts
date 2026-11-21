import { describe, it } from 'node:test';
import assert from 'node:assert';
import { POST } from '@/app/api/upload/route';

describe('Integration: /api/upload Route Handler', () => {
    it('returns 401 Unauthorized when user is not authenticated', async () => {
        const originalToken = process.env.BLOB_READ_WRITE_TOKEN;
        process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_fake_token_for_testing';

        try {
            const uploadPayload = {
                type: 'blob.generate-client-token',
                payload: {
                    pathname: 'test-book.pdf',
                    callbackUrl: 'http://localhost:3000/api/upload',
                    clientPayload: null,
                    multipart: false,
                },
            };

            const request = new Request('http://localhost:3000/api/upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(uploadPayload),
            });

            const response = await POST(request);
            const data = await response.json();

            assert.strictEqual(response.status, 401);
            assert.deepStrictEqual(data, { error: 'Unauthorized' });
        } finally {
            if (originalToken) {
                process.env.BLOB_READ_WRITE_TOKEN = originalToken;
            } else {
                delete process.env.BLOB_READ_WRITE_TOKEN;
            }
        }
    });

    it('returns 500 with friendly message when body is empty or invalid JSON', async () => {
        const request = new Request('http://localhost:3000/api/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: 'invalid-json',
        });

        const response = await POST(request);
        const data = await response.json();

        assert.strictEqual(response.status, 500);
        assert.deepStrictEqual(data, { error: 'Upload failed' });
    });
});
