import { NextRequest, NextResponse } from 'next/server';
import { verifyFlutterwaveTransaction } from '../../../../lib/flutterwave';
import { completeVerifiedOrder } from '../../../../lib/orders';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const txRef = searchParams.get('tx_ref');
  const transactionId = searchParams.get('transaction_id');

  console.log(`Payment callback received: status=${status}, txRef=${txRef}, transactionId=${transactionId}`);

  if ((status !== 'successful' && status !== 'completed') || !transactionId || !txRef) {
    console.warn('Payment failed or was cancelled by the user.');
    return NextResponse.redirect(new URL('/books?payment=cancelled', request.url));
  }

  try {
    const verifiedData = await verifyFlutterwaveTransaction(transactionId);
    const result = await completeVerifiedOrder(txRef, transactionId, verifiedData);

    if (!result.ok) {
      if (result.reason === 'not_found') {
        console.error(`Order not found for txRef: ${txRef}`);
        return NextResponse.redirect(new URL('/books?payment=notfound', request.url));
      }

      console.error(`Verification mismatch for txRef=${txRef}`);
      return NextResponse.redirect(
        new URL(`/books/${result.bookId}?payment=failed&reason=verification_mismatch`, request.url)
      );
    }

    return NextResponse.redirect(
      new URL(`/checkout/success?token=${result.downloadToken}`, request.url)
    );
  } catch (error) {
    console.error('Callback API route error during payment verification:', error);
    return NextResponse.redirect(new URL('/books?payment=error', request.url));
  }
}
