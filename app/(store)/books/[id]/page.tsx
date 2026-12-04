import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { getBookById, getBooks } from '../../../../actions/books';
import { Stars } from '../../../../components/Stars';
import { Badge } from '../../../../components/Badge';
import { Breadcrumbs } from '../../../../components/Breadcrumbs';
import { CheckoutForm } from '../../../../components/CheckoutForm';
import { BookGallery } from '../../../../components/BookGallery';
import { generateSEOMetadata, generateBookSchema, getSiteSeoSettings } from '../../../../lib/seo';
import { formatDate } from '../../../../utils/date';
import { formatCurrency, getPurchaseDisplay } from '../../../../lib/utils';
import { FileText, Globe, Calendar, FolderOpen } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

// 1. Dynamic SEO Metadata Generation
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [book, seo] = await Promise.all([getBookById(id), getSiteSeoSettings()]);

  if (!book) {
    return {
      title: 'Book Not Found',
      robots: { index: false, follow: false },
    };
  }

  const trimmedDesc =
    book.description.length > 155
      ? `${book.description.slice(0, 152).trim()}...`
      : book.description;

  return generateSEOMetadata({
    title: `${book.title} by ${book.author}`,
    description: trimmedDesc,
    image: book.coverImage,
    slug: `/books/${book.id}`,
    type: 'book',
    keywords: [
      book.title,
      book.author,
      book.category?.name || 'Ebook',
      `${book.title} ebook`,
      `${book.title} PDF`,
      seo.siteName,
    ],
    siteSettings: seo,
  });
}

export default async function BookDetailPage({ params }: Props) {
  const { id } = await params;
  const [book, allBooks, seo] = await Promise.all([
    getBookById(id),
    getBooks(),
    getSiteSeoSettings(),
  ]);

  if (!book) {
    notFound();
  }

  const finalPrice = book.discountPrice ? parseFloat(book.discountPrice) : parseFloat(book.price);
  const relatedBooks = allBooks
    .filter((b) => b.id !== book.id && (b.categoryId === book.categoryId || b.isBestseller))
    .slice(0, 4);

  // Construct Book + Product JSON-LD Schema
  const schemaData = generateBookSchema({
    id: book.id,
    title: book.title,
    subtitle: book.subtitle,
    author: book.author,
    description: book.description,
    price: finalPrice.toFixed(2),
    image: book.coverImage,
    pages: book.pages,
    language: book.language,
    categoryName: book.category?.name,
    publishedDate: book.publicationDate.toISOString(),
    ratingValue: book.rating,
    reviewCount: book.reviewCount || 0,
    siteName: seo.siteName,
  });

  return (
    <div className="w-full bg-[#FCFBF9] text-zinc-900 min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      {/* Schema Script */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />

      <div className="mx-auto max-w-6xl space-y-8">
        
        {/* Navigation Breadcrumbs */}
        <Breadcrumbs
          items={[
            { label: 'Books', href: '/books' },
            { label: book.title, href: `/books/${book.id}` },
          ]}
        />

        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          
          {/* Left Column: Images */}
          <div className="lg:col-span-5">
            <BookGallery coverImage={book.coverImage} images={book.images} />
          </div>

          {/* Right Column: Title, pricing & checkout form */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{book.category?.name}</Badge>
              {book.isBestseller && <Badge variant="accent">Best Seller</Badge>}
              {book.isFeatured && <Badge variant="default">Featured</Badge>}
            </div>

            {/* Title & Subtitle */}
            <div className="space-y-2">
              <h1 className="font-serif text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
                {book.title}
              </h1>
              {book.subtitle && (
                <p className="text-xl text-zinc-500 font-light italic">{book.subtitle}</p>
              )}
            </div>

            {/* Author */}
            <p className="text-sm text-zinc-500">
              By <span className="font-semibold text-zinc-800">{book.author}</span>
            </p>

            {/* Rating Stars & Purchase count */}
            <div className="flex items-center gap-4">
              <Stars rating={parseFloat(book.rating)} count={book.reviewCount} />
              <span className="text-xs text-zinc-400">•</span>
              <span className="text-xs font-semibold text-zinc-600 bg-[#F5F2EB] px-2.5 py-0.5 rounded-full">
                {getPurchaseDisplay(book)}
              </span>
            </div>

            {/* Price section */}
            <div className="flex items-baseline gap-3 pt-2">
              {book.discountPrice ? (
                <>
                  <span className="text-3xl font-extrabold text-zinc-900">
                    {formatCurrency(finalPrice)}
                  </span>
                  <span className="text-sm text-zinc-400 line-through">
                    {formatCurrency(book.price)}
                  </span>
                </>
              ) : (
                <span className="text-3xl font-extrabold text-zinc-900">
                  {formatCurrency(book.price)}
                </span>
              )}
            </div>

            {/* Description */}
            <div className="prose prose-zinc dark:prose-invert font-sans text-sm sm:text-base leading-relaxed text-zinc-600 space-y-4 pt-2 border-t border-zinc-100">
              <h2 className="font-serif text-base font-bold text-zinc-900">Book Description</h2>
              <p className="whitespace-pre-line leading-relaxed">{book.description}</p>
            </div>

            {/* Ebook Tech Specs */}
            <div className="grid grid-cols-2 gap-4 border-t border-b border-zinc-100 py-4 font-sans text-xs">
              <div className="flex items-center gap-2 text-zinc-600">
                <FileText className="h-4 w-4 text-zinc-400" />
                <span>Pages: <strong className="text-zinc-800">{book.pages} pages</strong></span>
              </div>
              <div className="flex items-center gap-2 text-zinc-600">
                <FolderOpen className="h-4 w-4 text-zinc-400" />
                <span>File Size: <strong className="text-zinc-800">{book.fileSize}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-zinc-600">
                <Globe className="h-4 w-4 text-zinc-400" />
                <span>Language: <strong className="text-zinc-800">{book.language}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-zinc-600">
                <Calendar className="h-4 w-4 text-zinc-400" />
                <span>Published: <strong className="text-zinc-800">{formatDate(book.publicationDate)}</strong></span>
              </div>
            </div>

            {/* Guest Checkout Form */}
            <CheckoutForm
              bookId={book.id}
              bookTitle={book.title}
              price={book.price}
              discountPrice={book.discountPrice}
            />

          </div>
        </div>

        {/* Related Books */}
        {relatedBooks.length > 0 && (
          <section className="border-t border-zinc-100 pt-12 space-y-6">
            <h2 className="font-serif text-2xl font-bold text-zinc-900">More Digital Ebooks</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:gap-x-8">
              {relatedBooks.map((rel) => (
                <Link key={rel.id} href={`/books/${rel.id}`} className="group flex flex-col">
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-zinc-100 shadow-sm border border-zinc-100">
                    <Image
                      src={rel.coverImage}
                      alt={rel.title}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="mt-3 flex flex-col flex-grow">
                    <span className="text-[10px] uppercase font-semibold text-zinc-400">{rel.category?.name}</span>
                    <h3 className="mt-1 font-serif text-sm font-bold text-zinc-900 line-clamp-1">{rel.title}</h3>
                    <div className="mt-auto pt-2 text-sm font-bold text-zinc-900">
                      {formatCurrency(rel.discountPrice || rel.price)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
