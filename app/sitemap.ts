import { MetadataRoute } from 'next';
import { getBooks, getBookCategories } from '../actions/books';
import { getBlogPosts, getBlogCategories } from '../actions/blog';
import { getSiteUrl } from '../lib/utils';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    { path: '', changeFrequency: 'daily', priority: 1.0 },
    { path: '/books', changeFrequency: 'daily', priority: 0.9 },
    { path: '/blog', changeFrequency: 'daily', priority: 0.9 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/privacy', changeFrequency: 'yearly', priority: 0.3 },
    { path: '/terms', changeFrequency: 'yearly', priority: 0.3 },
  ].map((route) => ({
    url: `${siteUrl}${route.path}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency as MetadataRoute.Sitemap[number]['changeFrequency'],
    priority: route.priority,
  }));

  let bookRoutes: MetadataRoute.Sitemap = [];
  let bookCategoryRoutes: MetadataRoute.Sitemap = [];
  try {
    const [books, categories] = await Promise.all([getBooks(), getBookCategories()]);
    bookRoutes = books.map((book) => ({
      url: `${siteUrl}/books/${book.id}`,
      lastModified: new Date(book.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.85,
      ...(book.coverImage && /^https?:\/\//i.test(book.coverImage)
        ? { images: [book.coverImage] }
        : {}),
    }));
    bookCategoryRoutes = categories.map((cat) => ({
      url: `${siteUrl}/books?category=${encodeURIComponent(cat.slug)}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));
  } catch (error) {
    console.error('Error generating sitemap book routes:', error);
  }

  let blogRoutes: MetadataRoute.Sitemap = [];
  let blogCategoryRoutes: MetadataRoute.Sitemap = [];
  try {
    const [posts, categories] = await Promise.all([getBlogPosts(), getBlogCategories()]);
    blogRoutes = posts.map((post) => ({
      url: `${siteUrl}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
      ...(post.coverImage && /^https?:\/\//i.test(post.coverImage)
        ? { images: [post.coverImage] }
        : {}),
    }));
    blogCategoryRoutes = categories.map((cat) => ({
      url: `${siteUrl}/blog?category=${encodeURIComponent(cat.slug)}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));
  } catch (error) {
    console.error('Error generating sitemap blog routes:', error);
  }

  return [
    ...staticRoutes,
    ...bookCategoryRoutes,
    ...blogCategoryRoutes,
    ...bookRoutes,
    ...blogRoutes,
  ];
}
