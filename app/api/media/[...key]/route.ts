import { NextRequest, NextResponse } from 'next/server';
import { getFromR2, getPublicBucketName, isR2Configured } from '../../../../lib/r2';

export const dynamic = 'force-dynamic';

/**
 * Fallback media endpoint for serving public images from Cloudflare R2 when R2_PUBLIC_URL
 * is not configured. Strictly allows only objects under the "images/" prefix.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    if (!isR2Configured()) {
      return new NextResponse('Storage not configured.', { status: 500 });
    }

    const { key: segments } = await context.params;
    const key = segments.join('/');

    // Security guard: prevent path traversal and ensure private PDFs can never be served here
    if (!key.startsWith('images/') || key.includes('..')) {
      return new NextResponse('Forbidden.', { status: 403 });
    }

    const { buffer, contentType } = await getFromR2({
      bucket: getPublicBucketName(),
      key,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType || 'image/webp',
        'Content-Length': buffer.length.toString(),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Media proxy error:', error);
    return new NextResponse('Image not found.', { status: 404 });
  }
}
