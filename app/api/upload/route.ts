import { NextRequest, NextResponse } from 'next/server';
import { checkAdminSession } from '../../../actions/auth';
import { optimizeImage } from '../../../utils/image';
import {
  getPrivateBucketName,
  getPublicBucketName,
  getPublicMediaUrl,
  isR2Configured,
  uploadToR2,
} from '../../../lib/r2';

export const dynamic = 'force-dynamic';

function sanitizeFileBase(name: string): string {
  return name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'file';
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

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const type = formData.get('type') as string | null; // "image" or "pdf"

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const originalBuffer = Buffer.from(arrayBuffer);
    const fileName = file.name || 'upload';

    if (type === 'pdf' || fileName.toLowerCase().endsWith('.pdf')) {
      const safeName = sanitizeFileBase(fileName);
      const key = `pdfs/${Date.now()}-${safeName}.pdf`;

      await uploadToR2({
        bucket: getPrivateBucketName(),
        key,
        body: originalBuffer,
        contentType: 'application/pdf',
        cacheControl: 'private, no-store',
      });

      // Return the private R2 object key (NOT a public URL)
      return NextResponse.json({ path: key });
    }

    // Inspect image format (Workers-compatible) and store in Cloudflare R2 public bucket/prefix
    const { buffer: optimizedBuffer, mimeType, extension } = await optimizeImage(
      originalBuffer,
      1200,
      80,
      file.type
    );
    const safeName = sanitizeFileBase(fileName);
    const key = `images/${Date.now()}-${safeName}.${extension}`;

    await uploadToR2({
      bucket: getPublicBucketName(),
      key,
      body: optimizedBuffer,
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000, immutable',
    });

    const url = getPublicMediaUrl(key);
    return NextResponse.json({ url, key });
  } catch (error: unknown) {
    console.error('Upload API route error:', error);
    const message = error instanceof Error ? error.message : 'Server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
