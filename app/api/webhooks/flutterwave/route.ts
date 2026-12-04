import { NextRequest, NextResponse } from 'next/server';
import { verifyFlutterwaveTransaction } from '../../../../lib/flutterwave';
import { completeVerifiedOrder } from '../../../../lib/orders';

export const dynamic = 'force-dynamic';

/**
 * Optional Flutterwave webhook handler for reliable background order completion
 * even if the customer closes their browser before redirect completes.
 */
export async function POST(request: NextRequest) {
  try {
    const webhookHash = process.env.FLUTTERWAVE_WEBHOOK_HASH?.replace(/^['"]|['"]$/g, '').trim();
    if (webhookHash) {
      const signature = request.headers.get('verif-hash');
      if (!signature || signature !== webhookHash) {
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
      }
    }

    const payload = await request.json();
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
