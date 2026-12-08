import {NextResponse} from "next/server";
import {handleUpload, HandleUploadBody} from "@vercel/blob/client";
import {auth} from "@clerk/nextjs/server";
import {MAX_FILE_SIZE} from "@/lib/constants";

export async function POST(request: Request): Promise<NextResponse> {
    try {
        const body = (await request.json()) as HandleUploadBody;

        const jsonResponse = await handleUpload({
            token: process.env.BOOK_READ_WRITE_TOKEN || process.env.bookified_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN,
            body,
            request,
            onBeforeGenerateToken: async () => {
                let userId: string | null = null;
                try {
                    const authResult = await auth();
                    userId = authResult?.userId || null;
                    if (!userId) {
                        console.warn('Upload auth returned no userId', {
                            sessionId: authResult?.sessionId ?? null,
                        });
                    }
                } catch (authError) {
                    console.error('Upload auth() error:', authError);
                    userId = null;
                }

                if(!userId) {
                    throw new Error('Unauthorized: User not authenticated');
                }

                return {
                    allowedContentTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
                    addRandomSuffix: true,
                    maximumSizeInBytes: MAX_FILE_SIZE,
                    tokenPayload: JSON.stringify({ userId })
                }
            },
            ...(process.env.VERCEL_BLOB_CALLBACK_URL || process.env.VERCEL_URL
                ? {
                      onUploadCompleted: async ({ blob, tokenPayload }) => {
                          console.log('File uploaded to blob: ', blob.url)

                          const payload = tokenPayload ? JSON.parse(tokenPayload) : null;
                          const userId = payload?.userId;
                          void userId;

                          // TODO: PostHog
                      },
                  }
                : {}),
        });

        return NextResponse.json(jsonResponse)
    } catch (e) {
        const message = e instanceof Error ? e.message : "An unknown error occurred";
        const status = message.includes('Unauthorized') ? 401 : 500;
        console.error('Upload error', e);
        const clientMessage = status === 401 ? 'Unauthorized' : 'Upload failed';
        return NextResponse.json({ error: clientMessage }, { status });
    }
}
