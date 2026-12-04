import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkAdminSession } from '../../../../actions/auth';
import {
  getPrivateBucketName,
  getR2PresignedPutUrl,
  isR2Configured,
} from '../../../../lib/r2';

export const dynamic = 'force-dynamic';

const presignSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1).default('application/pdf'),
});

function sanitizePdfBase(name: string): string {
  return name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'ebook';
}

export async function POST(request: NextRequest) {
  try {
    const isAdmin = await checkAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        {
          error:
            'Cloudflare R2 is not configured. Please add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME to your environment variables.',
        },
        { status: 500 }
      );
    }

    const body = await request.json();
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid upload request.' }, { status: 400 });
    }

    const { filename, contentType } = parsed.data;
    const key = `pdfs/${Date.now()}-${sanitizePdfBase(filename)}.pdf`;
    const uploadUrl = await getR2PresignedPutUrl({
      bucket: getPrivateBucketName(),
      key,
      contentType,
      expiresIn: 300,
    });

    return NextResponse.json({ uploadUrl, path: key });
  } catch (error: unknown) {
    console.error('Presign R2 upload error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate upload URL.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
