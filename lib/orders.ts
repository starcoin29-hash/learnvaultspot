import { db } from './db';
import { books, orders, payments } from '../db/schema';
import { and, eq, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { v4 as uuidv4 } from 'uuid';

interface VerifiedTransactionPayload {
  id: number | string;
  tx_ref: string;
  amount: number;
  currency: string;
  status: string;
  [key: string]: unknown;
}

export type CompleteOrderResult =
  | { ok: true; downloadToken: string; alreadyCompleted: boolean; bookId: string }
  | { ok: false; reason: 'not_found' | 'verification_mismatch'; bookId?: string };

/**
 * Verifies payment amount, currency, and reference against a pending order,
 * atomically marks the order completed, records the payment, and increments the
 * book's purchase count override when configured.
 */
export async function completeVerifiedOrder(
  txRef: string,
  transactionId: string,
  verifiedData: VerifiedTransactionPayload
): Promise<CompleteOrderResult> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.paymentReference, txRef),
  });

  if (!order) {
    return { ok: false, reason: 'not_found' };
  }

  if (order.status === 'completed' && order.downloadToken) {
    return {
      ok: true,
      downloadToken: order.downloadToken,
      alreadyCompleted: true,
      bookId: order.bookId,
    };
  }

  const orderAmount = parseFloat(order.amount);
  const chargedAmount = Number(verifiedData.amount);
  const expectedCurrency = (order.currency || 'USD').toUpperCase();
  const actualCurrency = (verifiedData.currency || '').toUpperCase();

  if (
    verifiedData.status !== 'successful' ||
    verifiedData.tx_ref !== order.paymentReference ||
    actualCurrency !== expectedCurrency ||
    !Number.isFinite(chargedAmount) ||
    Math.abs(chargedAmount - orderAmount) > 0.05
  ) {
    await db
      .update(orders)
      .set({
        status: 'failed',
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, order.id), ne(orders.status, 'completed')));

    return { ok: false, reason: 'verification_mismatch', bookId: order.bookId };
  }

  const newToken = uuidv4();
  let finalToken = newToken;
  let didCompleteNow = false;

  await db.transaction(async (tx) => {
    const updated = await tx
      .update(orders)
      .set({
        status: 'completed',
        downloadToken: newToken,
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, order.id), ne(orders.status, 'completed')))
      .returning({
        id: orders.id,
        downloadToken: orders.downloadToken,
      });

    if (updated.length === 0) {
      const latest = await tx.query.orders.findFirst({
        where: eq(orders.id, order.id),
      });
      if (latest?.downloadToken) {
        finalToken = latest.downloadToken;
      }
      return;
    }

    didCompleteNow = true;

    await tx.insert(payments).values({
      orderId: order.id,
      transactionId: String(transactionId),
      provider: 'flutterwave',
      amount: chargedAmount.toString(),
      status: verifiedData.status,
      payload: verifiedData,
    });

    await tx
      .update(books)
      .set({
        purchaseCountOverride: sql`CASE WHEN ${books.purchaseCountOverride} IS NOT NULL THEN ${books.purchaseCountOverride} + 1 ELSE NULL END`,
        updatedAt: new Date(),
      })
      .where(eq(books.id, order.bookId));
  });

  if (didCompleteNow) {
    revalidatePath('/');
    revalidatePath('/books');
    revalidatePath(`/books/${order.bookId}`);
    revalidatePath('/admin/dashboard');
    revalidatePath('/admin/dashboard/books');
    revalidatePath('/admin/dashboard/orders');
  }

  return {
    ok: true,
    downloadToken: finalToken,
    alreadyCompleted: !didCompleteNow,
    bookId: order.bookId,
  };
}
