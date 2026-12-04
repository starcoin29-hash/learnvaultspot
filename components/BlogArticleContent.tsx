import React from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface BlogArticleContentProps {
  content: string;
}

function isMeaningfulAlt(alt: string | undefined): alt is string {
  if (!alt) return false;
  const trimmed = alt.trim();
  if (!trimmed) return false;
  const generic = ['image', 'article image', 'blog image', 'related image'];
  return !generic.includes(trimmed.toLowerCase());
}

/**
 * Shared editorial Markdown renderer for both public blog post pages
 * and the admin live article preview.
 */
export function BlogArticleContent({ content }: BlogArticleContentProps) {
  return (
    <div className="leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h2 className="font-serif text-2xl font-bold text-zinc-950 mt-8 mb-3">{children}</h2>
          ),
          h2: ({ children }) => (
            <h2 className="font-serif text-2xl font-bold text-zinc-950 mt-8 mb-3">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-serif text-xl font-bold text-zinc-900 mt-6 mb-2">{children}</h3>
          ),
          p: ({ node, children }) => {
            const hasOnlyImage =
              node?.children?.length === 1 &&
              node.children[0]?.type === 'element' &&
              node.children[0]?.tagName === 'img';

            if (hasOnlyImage) {
              return <div className="my-6">{children}</div>;
            }

            return (
              <p className="whitespace-pre-line leading-loose text-zinc-700 mb-4">{children}</p>
            );
          },
          ul: ({ children }) => (
            <ul className="list-disc pl-6 space-y-2 mb-4 text-zinc-700">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-6 space-y-2 mb-4 text-zinc-700">{children}</ol>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-zinc-300 pl-4 italic text-zinc-600 my-4">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-8 border-zinc-200" />,
          img: ({ src, alt }) => {
            if (!src || typeof src !== 'string') return null;
            return (
              <figure className="my-6 overflow-hidden rounded-2xl border border-zinc-100 bg-zinc-50 shadow-sm">
                <img
                  src={src}
                  alt={alt || 'Article visual'}
                  loading="lazy"
                  className="w-full max-h-[540px] object-cover"
                />
                {isMeaningfulAlt(alt) && (
                  <figcaption className="px-4 py-2.5 text-xs text-zinc-500 bg-white border-t border-zinc-100 italic">
                    {alt}
                  </figcaption>
                )}
              </figure>
            );
          },
          a: ({ href, children }) => {
            const url = href || '#';
            const isRelative = url.startsWith('/');
            return (
              <Link
                href={url}
                target={isRelative ? undefined : '_blank'}
                rel={isRelative ? undefined : 'noopener noreferrer'}
                className="text-zinc-950 font-bold underline decoration-zinc-300 hover:decoration-zinc-900 transition-all"
              >
                {children}
              </Link>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
