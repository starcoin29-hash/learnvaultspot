'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, BookOpen, FileText, ArrowRight, Loader2 } from 'lucide-react';
import { formatCurrency } from '../lib/utils';

interface SearchBookResult {
  id: string;
  title: string;
  subtitle?: string | null;
  author: string;
  price: string;
  discountPrice?: string | null;
  coverImage: string;
  categoryName: string;
}

interface SearchPostResult {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  author: string;
  coverImage: string;
  readingTime: number;
  categoryName: string;
}

export function SearchDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [books, setBooks] = useState<SearchBookResult[]>([]);
  const [posts, setPosts] = useState<SearchPostResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setBooks([]);
      setPosts([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setBooks(data.books || []);
          setPosts(data.posts || []);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          console.error('Live search error:', err);
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const hasResults = books.length > 0 || posts.length > 0;

  return (
    <>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search ebooks and blog articles"
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3 text-xs text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Search...</span>
        <kbd className="hidden lg:inline-block rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-mono text-zinc-500 dark:bg-zinc-800">
          Ctrl K
        </kbd>
      </button>

      {/* Instant Search Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm p-4 pt-16 sm:pt-24"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Input Header */}
            <form onSubmit={handleSubmit} className="flex items-center border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
              <Search className="mr-3 h-4 w-4 text-zinc-400 flex-shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ebooks, topics, authors, or blog articles..."
                className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
              />
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin text-zinc-400" />}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            {/* Results Body */}
            <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
              {!query.trim() ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs text-zinc-500">
                    Type to search across all digital ebooks and blog posts instantly.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {['Education', 'Wealth', 'Health', 'Relationship'].map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => setQuery(topic)}
                        className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </div>
              ) : loading && !hasResults ? (
                <div className="py-10 text-center text-xs text-zinc-400">Searching library...</div>
              ) : !hasResults ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm font-medium text-zinc-700">No instant matches for &ldquo;{query}&rdquo;</p>
                  <p className="text-xs text-zinc-400">Try another keyword or browse our categories.</p>
                </div>
              ) : (
                <>
                  {books.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 px-1">
                        <BookOpen className="h-3.5 w-3.5" />
                        Ebooks ({books.length})
                      </div>
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-100">
                        {books.map((book) => {
                          const displayPrice = book.discountPrice || book.price;
                          return (
                            <Link
                              key={book.id}
                              href={`/books/${book.id}`}
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-3 p-3 hover:bg-zinc-50 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={book.coverImage}
                                  alt={book.title}
                                  className="h-12 w-9 rounded object-cover border border-zinc-100 flex-shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-zinc-900 truncate">{book.title}</div>
                                  <div className="text-xs text-zinc-400 truncate">
                                    By {book.author} • {book.categoryName}
                                  </div>
                                </div>
                              </div>
                              <div className="text-xs font-bold text-zinc-900 flex-shrink-0">
                                {formatCurrency(displayPrice)}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {posts.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 px-1">
                        <FileText className="h-3.5 w-3.5" />
                        Blog Articles ({posts.length})
                      </div>
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-100">
                        {posts.map((post) => (
                          <Link
                            key={post.id}
                            href={`/blog/${post.slug}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center justify-between gap-3 p-3 hover:bg-zinc-50 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={post.coverImage}
                                alt={post.title}
                                className="h-10 w-14 rounded object-cover border border-zinc-100 flex-shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-zinc-900 truncate">{post.title}</div>
                                <div className="text-xs text-zinc-400 truncate">
                                  {post.categoryName} • {post.readingTime} min read
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 text-zinc-400 flex-shrink-0" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-1">
                    <Link
                      href={`/search?q=${encodeURIComponent(query.trim())}`}
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-50 hover:bg-zinc-800 transition-colors"
                    >
                      View all results for &ldquo;{query.trim()}&rdquo;
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
