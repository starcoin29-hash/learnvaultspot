import { NextRequest, NextResponse } from 'next/server';
import { verifyFlutterwaveTransaction } from '../../../../lib/flutterwave';
import { completeVerifiedOrder } from '../../../../lib/orders';

export const dynamic = 'force-dynamic';

function timingSafeStringEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/**
 * Flutterwave webhook handler for reliable background order completion
 * even if the customer closes their browser before redirect completes.
 */
export async function POST(request: NextRequest) {
  try {
    const webhookHash = process.env.FLUTTERWAVE_WEBHOOK_HASH?.replace(/^['"]|['"]$/g, '').trim();
    if (webhookHash) {
      const signature = request.headers.get('verif-hash')?.trim();
      if (!signature || !timingSafeStringEqual(signature, webhookHash)) {
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === 'production') {
      console.warn('FLUTTERWAVE_WEBHOOK_HASH is not set; Flutterwave webhook signature verification is skipped.');
    }

    const rawBody = await request.text();
    if (!rawBody) {
      return NextResponse.json({ error: 'Empty webhook payload' }, { status: 400 });
    }

    let payload: { event?: string; data?: { id?: string | number; tx_ref?: string } };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const data = payload?.data;

    if (payload?.event !== 'charge.completed' || !data?.id || !data?.tx_ref) {
      return NextResponse.json({ received: true });
    }

    const verifiedData = await verifyFlutterwaveTransaction(String(data.id));
    await completeVerifiedOrder(String(data.tx_ref), String(data.id), verifiedData);

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Flutterwave webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
