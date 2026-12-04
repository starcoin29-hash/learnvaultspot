import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { getBooks } from '../../../actions/books';
import { getBlogPosts } from '../../../actions/blog';
import { Badge } from '../../../components/Badge';
import { Stars } from '../../../components/Stars';
import { Breadcrumbs } from '../../../components/Breadcrumbs';
import { formatCurrency, getPurchaseDisplay } from '../../../lib/utils';
import { formatDate } from '../../../utils/date';
import { generateSEOMetadata, getSiteSeoSettings } from '../../../lib/seo';
import { Search, BookOpen, FileText, ArrowRight } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams;
  const seo = await getSiteSeoSettings();
  const query = (q || '').trim();

  return generateSEOMetadata({
    title: query ? `Search results for "${query}"` : 'Search Library & Blog',
    description: 'Search ebooks and articles across Education, Wealth, Health, and Relationships.',
    slug: '/search',
    noIndex: true,
    follow: true,
    siteSettings: seo,
  });
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = (q || '').trim();
  const lower = query.toLowerCase();

  const [allBooks, allPosts] = await Promise.all([getBooks(), getBlogPosts()]);

  const matchedBooks = query
    ? allBooks.filter((book) =>
        [book.title, book.subtitle || '', book.author, book.description, book.category?.name || ''].some(
          (field) => field.toLowerCase().includes(lower)
        )
      )
    : allBooks.slice(0, 4);

  const matchedPosts = query
    ? allPosts.filter((post) =>
        [post.title, post.shortDescription, post.content, post.author, post.category?.name || ''].some(
          (field) => field.toLowerCase().includes(lower)
        )
      )
    : allPosts.slice(0, 6);

  return (
    <div className="w-full bg-[#FCFBF9] text-zinc-900 min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <Breadcrumbs items={[{ label: 'Search', href: '/search' }]} />

        {/* Search Header */}
        <div className="space-y-4">
          <h1 className="font-serif text-3xl font-extrabold tracking-tight sm:text-4xl text-zinc-900">
            {query ? `Results for "${query}"` : 'Search Ebooks & Articles'}
          </h1>
          <form action="/search" method="GET" className="flex max-w-xl items-center gap-2">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                name="q"
                defaultValue={query}
                placeholder="Search by keyword, topic, title, or author..."
                className="flex h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-900 px-6 text-xs font-semibold text-zinc-50 shadow-sm transition-colors hover:bg-zinc-800"
            >
              Search
            </button>
          </form>
        </div>

        {/* Ebooks Section */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <h2 className="font-serif text-xl font-bold flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-zinc-400" />
              {query ? `Matching Ebooks (${matchedBooks.length})` : 'Featured Ebooks'}
            </h2>
            <Link href="/books" className="text-xs font-semibold text-zinc-700 hover:text-zinc-900 flex items-center">
              All Books <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </div>

          {matchedBooks.length === 0 ? (
            <p className="text-sm text-zinc-500">No ebooks matched your search.</p>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-8">
              {matchedBooks.map((book) => (
                <Link key={book.id} href={`/books/${book.id}`} className="group flex flex-col">
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-zinc-100 shadow-sm border border-zinc-100">
                    <Image
                      src={book.coverImage}
                      alt={book.title}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="mt-3 flex flex-col flex-grow">
                    <span className="text-[10px] uppercase font-semibold text-zinc-400">{book.category?.name}</span>
                    <h3 className="mt-1 font-serif text-sm font-bold text-zinc-900 line-clamp-1">{book.title}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">By {book.author}</p>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <Stars rating={parseFloat(book.rating)} showText={false} />
                      <span className="text-[10px] text-zinc-400">{getPurchaseDisplay(book)}</span>
                    </div>
                    <div className="mt-auto pt-2 flex items-baseline gap-2">
                      {book.discountPrice ? (
                        <>
                          <span className="text-sm font-bold text-zinc-900">{formatCurrency(book.discountPrice)}</span>
                          <span className="text-xs text-zinc-400 line-through">{formatCurrency(book.price)}</span>
                        </>
                      ) : (
                        <span className="text-sm font-bold text-zinc-900">{formatCurrency(book.price)}</span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Blog Articles Section */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <h2 className="font-serif text-xl font-bold flex items-center gap-2">
              <FileText className="h-5 w-5 text-zinc-400" />
              {query ? `Matching Blog Articles (${matchedPosts.length})` : 'Latest Blog Articles'}
            </h2>
            <Link href="/blog" className="text-xs font-semibold text-zinc-700 hover:text-zinc-900 flex items-center">
              All Articles <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </div>

          {matchedPosts.length === 0 ? (
            <p className="text-sm text-zinc-500">No blog articles matched your search.</p>
          ) : (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {matchedPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group flex flex-col bg-white border border-zinc-100 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 border-b border-zinc-50">
                    <Image
                      src={post.coverImage}
                      alt={post.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                    <div className="absolute top-3 left-3">
                      <Badge variant="secondary">{post.category?.name}</Badge>
                    </div>
                  </div>
                  <div className="p-5 flex flex-col flex-grow">
                    <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-medium">
                      <span>{formatDate(post.publishedDate)}</span>
                      <span>•</span>
                      <span>{post.readingTime} min read</span>
                    </div>
                    <h3 className="mt-2 font-serif text-base font-bold text-zinc-900 leading-tight">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-xs text-zinc-500 leading-relaxed line-clamp-3">
                      {post.shortDescription}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
