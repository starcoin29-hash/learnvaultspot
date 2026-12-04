'use client';

import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight, Images } from 'lucide-react';

interface BlogImageGalleryProps {
  images: string[];
  postTitle: string;
}

export function BlogImageGallery({ images, postTitle }: BlogImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (!images || images.length === 0) return null;

  const closeModal = () => setActiveIndex(null);
  const showPrev = () =>
    setActiveIndex((prev) => (prev === null ? null : (prev - 1 + images.length) % images.length));
  const showNext = () =>
    setActiveIndex((prev) => (prev === null ? null : (prev + 1) % images.length));

  return (
    <section className="mt-10 pt-8 border-t border-zinc-100 space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        <Images className="h-4 w-4 text-zinc-400" />
        <span>Related Visuals ({images.length})</span>
      </div>

      <div
        className={`grid gap-4 ${
          images.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        {images.map((url, idx) => (
          <button
            key={url + idx}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative overflow-hidden rounded-2xl border border-zinc-100 bg-zinc-50 shadow-sm text-left transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-zinc-400"
          >
            <img
              src={url}
              alt={`${postTitle} visual ${idx + 1}`}
              loading="lazy"
              className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                images.length === 1 ? 'max-h-[460px]' : 'aspect-[16/10]'
              }`}
            />
          </button>
        ))}
      </div>

      {/* Lightbox Modal */}
      {activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={closeModal}
        >
          <div
            className="relative max-w-4xl w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close image preview"
              className="absolute -top-12 right-0 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>

            {images.length > 1 && (
              <button
                type="button"
                onClick={showPrev}
                aria-label="Previous image"
                className="absolute left-2 rounded-full bg-black/50 p-2 text-white hover:bg-black/75"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <img
              src={images[activeIndex]}
              alt={`${postTitle} visual ${activeIndex + 1}`}
              className="max-h-[82vh] w-auto rounded-2xl object-contain shadow-2xl"
            />

            {images.length > 1 && (
              <button
                type="button"
                onClick={showNext}
                aria-label="Next image"
                className="absolute right-2 rounded-full bg-black/50 p-2 text-white hover:bg-black/75"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
