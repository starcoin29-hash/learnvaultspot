import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

const FALLBACK_SITE_URL = 'https://learnvaultspot.vercel.app';

/**
 * Combines tailwind-merge and clsx to safely merge class names.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes and validates the canonical site URL from NEXT_PUBLIC_APP_URL.
 */
export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/^['"]|['"]$/g, '').trim();
  if (!raw) return FALLBACK_SITE_URL;

  let url = raw;
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  url = url.replace(/\/+$/, '');

  try {
    new URL(url);
    return url;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

/**
 * Formats a numeric or string monetary amount in USD (or specified currency).
 */
export function formatCurrency(amount: number | string, currency = 'USD'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(num)) {
    return '$0.00';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Returns the effective displayed purchase count for a book.
 * Uses the admin-configured count when set (which auto-increments on sales),
 * or falls back to the verified completed orders count.
 */
export function getBookPurchaseCount(book: {
  purchaseCountOverride?: number | null;
  completedOrdersCount?: number;
  orders?: { status: string }[];
}): number {
  if (book.purchaseCountOverride !== null && book.purchaseCountOverride !== undefined) {
    return book.purchaseCountOverride;
  }
  if (typeof book.completedOrdersCount === 'number') {
    return book.completedOrdersCount;
  }
  return book.orders?.filter((o) => o.status === 'completed').length || 0;
}

/**
 * Formats the reader purchase social-proof label for storefront cards and detail pages.
 */
export function getPurchaseDisplay(book: {
  purchaseCountOverride?: number | null;
  completedOrdersCount?: number;
  orders?: { status: string }[];
}): string {
  return `Purchased by ${getBookPurchaseCount(book).toLocaleString()} readers`;
}

/**
 * Parses blog post related/gallery image URLs stored in featuredImage.
 * Supports null/empty, a single URL string, or a JSON string array of URLs.
 */
export function parseBlogGalleryImages(featuredImage: string | null | undefined): string[] {
  if (!featuredImage) return [];
  const trimmed = featuredImage.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        );
      }
    } catch {
      // Fallback to single URL handling
    }
  }

  return [trimmed];
}

/**
 * Serializes blog post related/gallery image URLs into the featuredImage column
 * without requiring a schema change.
 */
export function serializeBlogGalleryImages(urls: string[]): string | null {
  const cleaned = urls.map((u) => u.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  if (cleaned.length === 1) return cleaned[0];
  return JSON.stringify(cleaned);
}
