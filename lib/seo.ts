import { cache } from 'react';
import { Metadata } from 'next';
import { getWebsiteSetting } from '../actions/settings';
import { getSiteUrl } from './utils';

export interface SiteSeoSettings {
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  twitterHandle: string;
  googleVerificationCode?: string;
}

const DEFAULT_SEO_SETTINGS: SiteSeoSettings = {
  siteName: 'Learn Vault Spot',
  defaultTitle: 'Learn Vault Spot | Digital Bookstore & Blog',
  defaultDescription:
    'Curated digital bookstore and insightful blog covering Education, Wealth, Health, and Relationships. Instant PDF downloads with no accounts required.',
  twitterHandle: '@learnvault',
};

/**
 * Fetches SEO settings from the database once per request, falling back safely
 * if settings have not been configured or DB is unavailable during build.
 */
export const getSiteSeoSettings = cache(async (): Promise<SiteSeoSettings> => {
  try {
    const dbSeo = await getWebsiteSetting('seo_settings');
    if (!dbSeo || typeof dbSeo !== 'object') {
      return {
        ...DEFAULT_SEO_SETTINGS,
        googleVerificationCode: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
      };
    }

    return {
      siteName: dbSeo.siteName?.trim() || DEFAULT_SEO_SETTINGS.siteName,
      defaultTitle: dbSeo.defaultTitle?.trim() || DEFAULT_SEO_SETTINGS.defaultTitle,
      defaultDescription: dbSeo.defaultDescription?.trim() || DEFAULT_SEO_SETTINGS.defaultDescription,
      twitterHandle: dbSeo.twitterHandle?.trim() || DEFAULT_SEO_SETTINGS.twitterHandle,
      googleVerificationCode:
        dbSeo.googleVerificationCode?.trim() ||
        process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
        undefined,
    };
  } catch {
    return {
      ...DEFAULT_SEO_SETTINGS,
      googleVerificationCode: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    };
  }
});

interface SEOOptions {
  title: string;
  description: string;
  image?: string;
  slug?: string;
  type?: 'website' | 'article' | 'book';
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  section?: string;
  keywords?: string[];
  noIndex?: boolean;
  follow?: boolean;
  absoluteTitle?: boolean;
  siteSettings?: SiteSeoSettings;
}

function resolveAbsoluteImageUrl(image: string | undefined, siteUrl: string): string {
  if (!image) return `${siteUrl}/opengraph-image`;
  if (/^https?:\/\//i.test(image)) return image;
  const normalizedPath = image.startsWith('/') ? image : `/${image}`;
  return `${siteUrl}${normalizedPath}`;
}

/**
 * Generates standard Next.js Metadata objects for App Router pages.
 * Integrates openGraph, twitter, canonical URLs, and Googlebot directives.
 */
export function generateSEOMetadata(options: SEOOptions): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = options.siteSettings?.siteName || DEFAULT_SEO_SETTINGS.siteName;
  const twitterCreator = options.siteSettings?.twitterHandle || DEFAULT_SEO_SETTINGS.twitterHandle;

  const cleanSlug = options.slug
    ? options.slug.startsWith('/')
      ? options.slug
      : `/${options.slug}`
    : '/';
  const canonicalUrl = cleanSlug === '/' ? siteUrl : `${siteUrl}${cleanSlug}`;

  const fullTitle = options.absoluteTitle ? options.title : `${options.title} | ${siteName}`;
  const siteDescription = options.description;
  const ogImageUrl = resolveAbsoluteImageUrl(options.image, siteUrl);
  const shouldIndex = !options.noIndex;
  const shouldFollow = options.follow ?? true;

  return {
    title: options.absoluteTitle ? { absolute: options.title } : options.title,
    description: siteDescription,
    keywords: options.keywords || [
      'education ebooks',
      'wealth building books',
      'health optimization guides',
      'relationship advice',
      'digital bookstore',
      'learn vault spot',
    ],
    metadataBase: new URL(siteUrl),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: fullTitle,
      description: siteDescription,
      url: canonicalUrl,
      siteName,
      locale: 'en_US',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: options.title,
        },
      ],
      type: options.type || 'website',
      ...(options.type === 'article' && options.publishedTime
        ? {
            publishedTime: options.publishedTime,
            ...(options.modifiedTime ? { modifiedTime: options.modifiedTime } : {}),
            ...(options.section ? { section: options.section } : {}),
            authors: options.author ? [options.author] : undefined,
          }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: siteDescription,
      images: [ogImageUrl],
      creator: twitterCreator,
    },
    robots: {
      index: shouldIndex,
      follow: shouldFollow,
      googleBot: {
        index: shouldIndex,
        follow: shouldFollow,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

/**
 * Generates Organization + WebSite (with SearchAction) JSON-LD schema for Google.
 */
export function generateWebsiteSchema(settings?: SiteSeoSettings) {
  const siteUrl = getSiteUrl();
  const siteName = settings?.siteName || DEFAULT_SEO_SETTINGS.siteName;
  const description = settings?.defaultDescription || DEFAULT_SEO_SETTINGS.defaultDescription;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: siteName,
        url: siteUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${siteUrl}/logo.jpg`,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: siteName,
        description,
        publisher: {
          '@id': `${siteUrl}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${siteUrl}/search?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

/**
 * Returns structured JSON-LD data for Ebook Product & Book Rich Snippets in USD.
 */
export function generateBookSchema(book: {
  id: string;
  title: string;
  subtitle?: string | null;
  author: string;
  description: string;
  price: string;
  image: string;
  pages: number;
  language?: string;
  categoryName?: string;
  publishedDate?: string;
  ratingValue: string;
  reviewCount: number;
  siteName?: string;
}) {
  const siteUrl = getSiteUrl();
  const bookUrl = `${siteUrl}/books/${book.id}`;
  const imageUrl = resolveAbsoluteImageUrl(book.image, siteUrl);
  const sellerName = book.siteName || DEFAULT_SEO_SETTINGS.siteName;

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['Book', 'Product'],
    name: book.title,
    ...(book.subtitle ? { alternativeHeadline: book.subtitle } : {}),
    author: {
      '@type': 'Person',
      name: book.author,
    },
    description: book.description,
    image: imageUrl,
    url: bookUrl,
    sku: book.id,
    bookFormat: 'https://schema.org/EBook',
    numberOfPages: book.pages,
    inLanguage: book.language || 'English',
    ...(book.categoryName ? { genre: book.categoryName, category: book.categoryName } : {}),
    ...(book.publishedDate ? { datePublished: book.publishedDate } : {}),
    brand: {
      '@type': 'Brand',
      name: sellerName,
    },
    offers: {
      '@type': 'Offer',
      price: Number(parseFloat(book.price) || 0).toFixed(2),
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: bookUrl,
      seller: {
        '@type': 'Organization',
        name: sellerName,
      },
    },
  };

  if (book.reviewCount > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: book.ratingValue,
      reviewCount: book.reviewCount,
      bestRating: '5',
      worstRating: '1',
    };
  }

  return schema;
}

/**
 * Returns structured JSON-LD data for a BlogPosting schema.
 */
export function generateArticleSchema(post: {
  title: string;
  description: string;
  image: string;
  author: string;
  publishedDate: string;
  modifiedDate?: string;
  slug: string;
  categoryName?: string;
  readingTime?: number;
  wordCount?: number;
  siteName?: string;
}) {
  const siteUrl = getSiteUrl();
  const postUrl = `${siteUrl}/blog/${post.slug}`;
  const imageUrl = resolveAbsoluteImageUrl(post.image, siteUrl);
  const publisherName = post.siteName || DEFAULT_SEO_SETTINGS.siteName;

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    image: imageUrl,
    author: {
      '@type': 'Person',
      name: post.author,
    },
    publisher: {
      '@type': 'Organization',
      name: publisherName,
      logo: {
        '@type': 'ImageObject',
        url: `${siteUrl}/logo.jpg`,
      },
    },
    datePublished: post.publishedDate,
    dateModified: post.modifiedDate || post.publishedDate,
    ...(post.categoryName ? { articleSection: post.categoryName } : {}),
    ...(post.readingTime ? { timeRequired: `PT${post.readingTime}M` } : {}),
    ...(post.wordCount ? { wordCount: post.wordCount } : {}),
    url: postUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
  };
}

/**
 * Generates an ItemList JSON-LD schema for catalog and blog index pages.
 */
export function generateItemListSchema(
  items: Array<{ name: string; url: string; image?: string }>,
  listName: string
) {
  const siteUrl = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    numberOfItems: items.length,
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      url: item.url.startsWith('http') ? item.url : `${siteUrl}${item.url}`,
      ...(item.image ? { image: resolveAbsoluteImageUrl(item.image, siteUrl) } : {}),
    })),
  };
}
