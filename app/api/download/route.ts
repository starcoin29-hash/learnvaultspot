import { NextRequest, NextResponse } from 'next/server';
import { db } from '../../../lib/db';
import { orders } from '../../../db/schema';
import { eq } from 'drizzle-orm';
import { getFromR2, getPrivateBucketName, isR2Configured } from '../../../lib/r2';
import { getSupabaseAdmin, isSupabaseStorageConfigured } from '../../../lib/supabase';
import { watermarkPdf } from '../../../lib/pdf';
import slugify from 'slugify';
import { formatDate } from '../../../utils/date';

export const dynamic = 'force-dynamic';

async function fetchRawPdfBuffer(pdfFilePath: string): Promise<Buffer | null> {
  if (isR2Configured()) {
    try {
      const { buffer } = await getFromR2({
        bucket: getPrivateBucketName(),
        key: pdfFilePath,
      });
      return buffer;
    } catch (r2Error: unknown) {
      const errName = (r2Error as { name?: string })?.name;
      const statusCode = (r2Error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      const isNotFound = errName === 'NoSuchKey' || statusCode === 404;

      if (!isNotFound || !isSupabaseStorageConfigured()) {
        console.error(`Cloudflare R2 download error for key ${pdfFilePath}:`, r2Error);
        return null;
      }
      console.warn(`Key ${pdfFilePath} not found in R2; attempting legacy Supabase Storage fallback.`);
    }
  }

  if (isSupabaseStorageConfigured()) {
    const { data: fileData, error: downloadError } = await getSupabaseAdmin().storage
      .from('books-private')
      .download(pdfFilePath);

    if (downloadError || !fileData) {
      console.error(`Legacy Supabase Storage download error for path ${pdfFilePath}:`, downloadError);
      return null;
    }

    const arrayBuffer = await fileData.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  return null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!token) {
    return new NextResponse('Missing download token.', { status: 400 });
  }

  try {
    // 1. Verify token exists and is associated with a completed order
    const order = await db.query.orders.findFirst({
      where: eq(orders.downloadToken, token),
      with: {
        book: true,
      },
    });

    if (!order || order.status !== 'completed') {
      return new NextResponse('Invalid or expired download token.', { status: 403 });
    }

    const book = order.book;
    if (!book || !book.pdfFilePath) {
      return new NextResponse('Book file not found.', { status: 404 });
    }

    // 2. Fetch the raw PDF from Cloudflare R2 (with optional read-only legacy fallback)
    const rawPdfBuffer = await fetchRawPdfBuffer(book.pdfFilePath);
    if (!rawPdfBuffer) {
      return new NextResponse('Unable to retrieve file from storage.', { status: 500 });
    }

    // 3. Inject Watermark
    console.log(`Injecting watermark for Order #${order.id} (Customer: ${order.customerEmail})`);
    const watermarkedBuffer = await watermarkPdf(rawPdfBuffer, {
      name: order.customerName,
      email: order.customerEmail,
      orderId: order.id,
      date: formatDate(order.createdAt),
    });

    // 4. Increment download count in the database
    await db
      .update(orders)
      .set({
        downloadCount: order.downloadCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    // 5. Generate a clean attachment filename
    const safeTitle = slugify(book.title, { lower: true, strict: true }) || 'book';
    const filename = `${safeTitle}-learn-vault.pdf`;

    // 6. Stream the watermarked file back as an attachment
    return new NextResponse(new Uint8Array(watermarkedBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': watermarkedBuffer.length.toString(),
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      },
    });
  } catch (error) {
    console.error('Error during book download streaming:', error);
    return new NextResponse('An error occurred during file download. Please contact support.', { status: 500 });
  }
}
