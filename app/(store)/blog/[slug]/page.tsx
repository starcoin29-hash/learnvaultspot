import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { getBlogPostBySlug, getBlogPosts } from '../../../../actions/blog';
import { getBooks } from '../../../../actions/books';
import { Badge } from '../../../../components/Badge';
import { Breadcrumbs } from '../../../../components/Breadcrumbs';
import { BlogArticleContent } from '../../../../components/BlogArticleContent';
import { BlogImageGallery } from '../../../../components/BlogImageGallery';
import { generateSEOMetadata, generateArticleSchema, getSiteSeoSettings } from '../../../../lib/seo';
import { formatCurrency, getSiteUrl, parseBlogGalleryImages } from '../../../../lib/utils';
import { formatDate } from '../../../../utils/date';
import { BookOpen, Clock, User, ArrowRight } from 'lucide-react';
import { ShareButtons } from '../../../../components/ShareButtons';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
}

// 1. Dynamic SEO Metadata Generation
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [post, seo] = await Promise.all([getBlogPostBySlug(slug), getSiteSeoSettings()]);

  if (!post) {
    return {
      title: 'Article Not Found',
      robots: { index: false, follow: false },
    };
  }

  return generateSEOMetadata({
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.shortDescription,
    image: post.coverImage,
    slug: `/blog/${post.slug}`,
    type: 'article',
    publishedTime: post.publishedDate.toISOString(),
    modifiedTime: post.updatedAt.toISOString(),
    author: post.author,
    section: post.category?.name,
    keywords: [
      post.title,
      post.category?.name || 'Blog',
      post.author,
      seo.siteName,
    ],
    siteSettings: seo,
  });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const [post, allPosts, allBooks, seo] = await Promise.all([
    getBlogPostBySlug(slug),
    getBlogPosts(),
    getBooks(),
    getSiteSeoSettings(),
  ]);

  if (!post) {
    notFound();
  }

  const relatedArticles = allPosts
    .filter((p) => p.categoryId === post.categoryId && p.id !== post.id)
    .slice(0, 3);

  const recommendedBooks = allBooks
    .filter((b) => b.category?.slug === post.category?.slug || b.isFeatured || b.isBestseller)
    .slice(0, 2);

  const wordCount = post.content
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  // Construct Article JSON-LD Schema
  const schemaData = generateArticleSchema({
    title: post.title,
    description: post.seoDescription || post.shortDescription,
    image: post.coverImage,
    author: post.author,
    publishedDate: post.publishedDate.toISOString(),
    modifiedDate: post.updatedAt.toISOString(),
    slug: post.slug,
    categoryName: post.category?.name,
    readingTime: post.readingTime,
    wordCount,
    siteName: seo.siteName,
  });

  const postUrl = `${getSiteUrl()}/blog/${post.slug}`;
  const relatedImages = parseBlogGalleryImages(post.featuredImage);

  return (
    <article className="w-full bg-[#FCFBF9] text-zinc-900 min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      {/* Schema Script */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />

      <div className="mx-auto max-w-4xl space-y-8">
        {/* Navigation Breadcrumbs */}
        <Breadcrumbs
          items={[
            { label: 'Blog', href: '/blog' },
            { label: post.title, href: `/blog/${post.slug}` },
          ]}
        />

        {/* Main Article Header */}
        <header className="space-y-6 text-center md:text-left">
          <Badge variant="secondary">{post.category?.name}</Badge>

          <h1 className="font-serif text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl text-zinc-950 leading-tight">
            {post.title}
          </h1>

          <p className="text-zinc-500 font-sans text-sm sm:text-base leading-relaxed max-w-2xl italic">
            {post.shortDescription}
          </p>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-6 pt-4 border-t border-zinc-100 font-sans text-xs text-zinc-500">
            <div className="flex items-center gap-1.5">
              <User className="h-4 w-4 text-zinc-400" />
              <span>By <strong className="text-zinc-700">{post.author}</strong></span>
            </div>
            <div className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-zinc-400" />
              <span>Published: <strong className="text-zinc-700">{formatDate(post.publishedDate)}</strong></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-zinc-400" />
              <span>Read Time: <strong className="text-zinc-700">{post.readingTime} min read</strong></span>
            </div>
          </div>
        </header>

        {/* Article Cover Image */}
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-zinc-100 shadow-sm border border-zinc-100">
          <Image
            src={post.coverImage}
            alt={post.title}
            fill
            sizes="(max-width: 1024px) 100vw, 896px"
            priority
            className="object-cover"
          />
        </div>

        {/* Article Content Layout */}
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start pt-6">
          {/* Left Column: Post Body */}
          <div className="lg:col-span-8 font-sans text-sm sm:text-base leading-loose text-zinc-700 space-y-6">
            <BlogArticleContent content={post.content} />

            {/* Related / Gallery Images uploaded in admin */}
            <BlogImageGallery images={relatedImages} postTitle={post.title} />

            {/* Social Sharing block */}
            <ShareButtons postUrl={postUrl} postTitle={post.title} />
          </div>

          {/* Right Column: Sidebar CTA & Recommended Books */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="rounded-2xl border border-zinc-200/50 bg-[#FAF7F0] p-6 space-y-4">
              <h2 className="font-serif text-base font-bold">Recommended Ebooks</h2>
              <p className="text-xs text-zinc-500 font-sans leading-relaxed">
                Looking for actionable guidebooks to study these concepts further?
              </p>

              {recommendedBooks.length > 0 && (
                <div className="space-y-3 pt-1">
                  {recommendedBooks.map((book) => (
                    <Link
                      key={book.id}
                      href={`/books/${book.id}`}
                      className="flex items-center gap-3 rounded-xl border border-zinc-200/70 bg-white p-2.5 hover:border-zinc-400 transition-colors"
                    >
                      <div className="relative h-14 w-10 flex-shrink-0 overflow-hidden rounded bg-zinc-100">
                        <Image
                          src={book.coverImage}
                          alt={book.title}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-grow">
                        <div className="font-serif text-xs font-bold text-zinc-900 truncate">{book.title}</div>
                        <div className="text-[11px] text-zinc-500 truncate">{book.author}</div>
                        <div className="text-xs font-bold text-zinc-900 mt-0.5">
                          {formatCurrency(book.discountPrice || book.price)}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              <Link
                href="/books"
                className="w-full inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-zinc-50 transition-colors hover:bg-zinc-800"
              >
                Explore Bookstore
              </Link>
            </div>
          </aside>
        </div>

        {/* Related Articles Section */}
        {relatedArticles.length > 0 && (
          <section className="border-t border-zinc-100 pt-16 space-y-8">
            <div>
              <h2 className="font-serif text-xl font-bold tracking-tight">Related Articles</h2>
              <p className="text-xs text-zinc-400 font-sans mt-0.5">Explore matching subjects</p>
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              {relatedArticles.map((p) => (
                <Link
                  key={p.id}
                  href={`/blog/${p.slug}`}
                  className="group flex flex-col bg-white border border-zinc-100 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 border-b border-zinc-50">
                    <Image
                      src={p.coverImage}
                      alt={p.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 250px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.01]"
                    />
                  </div>
                  <div className="p-4 flex flex-col flex-grow">
                    <span className="text-[9px] uppercase font-semibold text-zinc-400">{p.category?.name}</span>
                    <h3 className="mt-1 font-serif text-sm font-bold text-zinc-900 group-hover:text-zinc-700 line-clamp-2">
                      {p.title}
                    </h3>
                    <div className="mt-auto pt-3 flex items-center text-[10px] font-semibold text-zinc-900 group-hover:text-zinc-600">
                      Read Article <ArrowRight className="ml-1 h-3 w-3" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
