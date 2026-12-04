import { NextResponse } from 'next/server';
import { getBlogPosts } from '../../actions/blog';
import { getBooks } from '../../actions/books';
import { getSiteSeoSettings } from '../../lib/seo';
import { getSiteUrl } from '../../lib/utils';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const siteUrl = getSiteUrl();
  const [seo, posts, books] = await Promise.all([
    getSiteSeoSettings(),
    getBlogPosts(),
    getBooks(),
  ]);

  const blogItems = posts.slice(0, 30).map((post) => ({
    title: post.title,
    link: `${siteUrl}/blog/${post.slug}`,
    guid: `${siteUrl}/blog/${post.slug}`,
    description: post.shortDescription,
    pubDate: new Date(post.publishedDate).toUTCString(),
    category: post.category?.name || 'Article',
  }));

  const bookItems = books.slice(0, 20).map((book) => ({
    title: `Ebook: ${book.title} by ${book.author}`,
    link: `${siteUrl}/books/${book.id}`,
    guid: `${siteUrl}/books/${book.id}`,
    description: book.description.slice(0, 280),
    pubDate: new Date(book.publicationDate).toUTCString(),
    category: book.category?.name || 'Ebook',
  }));

  const items = [...blogItems, ...bookItems].sort(
    (a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime()
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(seo.siteName)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(seo.defaultDescription)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
    ${items
      .map(
        (item) => `<item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.guid)}</guid>
      <description>${escapeXml(item.description)}</description>
      <category>${escapeXml(item.category)}</category>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
    </item>`
      )
      .join('\n    ')}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400',
    },
  });
}
