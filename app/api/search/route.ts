import { NextRequest, NextResponse } from 'next/server';
import { getBooks } from '../../../actions/books';
import { getBlogPosts } from '../../../actions/blog';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get('q') || '').trim();

  if (!rawQuery) {
    return NextResponse.json({ books: [], posts: [] });
  }

  const query = rawQuery.toLowerCase();

  try {
    const [allBooks, allPosts] = await Promise.all([getBooks(), getBlogPosts()]);

    const matchingBooks = allBooks
      .filter((book) => {
        const haystacks = [
          book.title,
          book.subtitle || '',
          book.author,
          book.description,
          book.category?.name || '',
        ];
        return haystacks.some((text) => text.toLowerCase().includes(query));
      })
      .slice(0, 6)
      .map((book) => ({
        id: book.id,
        title: book.title,
        subtitle: book.subtitle,
        author: book.author,
        price: book.price,
        discountPrice: book.discountPrice,
        coverImage: book.coverImage,
        categoryName: book.category?.name || 'Ebook',
      }));

    const matchingPosts = allPosts
      .filter((post) => {
        const haystacks = [
          post.title,
          post.shortDescription,
          post.content,
          post.author,
          post.category?.name || '',
        ];
        return haystacks.some((text) => text.toLowerCase().includes(query));
      })
      .slice(0, 6)
      .map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        shortDescription: post.shortDescription,
        author: post.author,
        coverImage: post.coverImage,
        readingTime: post.readingTime,
        categoryName: post.category?.name || 'Article',
      }));

    return NextResponse.json(
      {
        books: matchingBooks,
        posts: matchingPosts,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json({ books: [], posts: [] }, { status: 500 });
  }
}
