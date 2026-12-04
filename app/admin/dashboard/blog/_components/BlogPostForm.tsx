'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { blogPostSchema, BlogPostInput } from '../../../../../schemas/blog';
import { Input } from '../../../../../components/ui/Input';
import { Textarea } from '../../../../../components/ui/Textarea';
import { Select } from '../../../../../components/ui/Select';
import { Button } from '../../../../../components/ui/Button';
import { Card } from '../../../../../components/ui/Card';
import { BlogArticleContent } from '../../../../../components/BlogArticleContent';
import { parseBlogGalleryImages, serializeBlogGalleryImages } from '../../../../../lib/utils';
import {
  Upload,
  ImagePlus,
  Trash2,
  Eye,
  PenLine,
  Heading2,
  Heading3,
  Bold,
  Italic,
  List,
  Quote,
  Link2,
  Loader2,
  Plus,
  CornerDownLeft,
} from 'lucide-react';

interface BlogPostFormProps {
  initialData?: any;
  categories: { id: string; name: string }[];
  onSubmitAction: (data: BlogPostInput) => Promise<{ success: boolean; error?: string; slug?: string }>;
}

interface EmbeddedMarkdownImage {
  raw: string;
  alt: string;
  url: string;
}

function extractMarkdownImages(content: string): EmbeddedMarkdownImage[] {
  const regex = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
  const results: EmbeddedMarkdownImage[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    results.push({
      raw: match[0],
      alt: match[1] || 'Article visual',
      url: match[2],
    });
  }
  return results;
}

export function BlogPostForm({ initialData, categories, onSubmitAction }: BlogPostFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');

  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);

  const [relatedImages, setRelatedImages] = useState<string[]>(() =>
    parseBlogGalleryImages(initialData?.featuredImage)
  );

  // File uploading states
  const [uploadState, setUploadState] = useState<{
    cover: boolean;
    inline: boolean;
    related: boolean;
  }>({
    cover: false,
    inline: false,
    related: false,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<BlogPostInput>({
    resolver: zodResolver(blogPostSchema),
    defaultValues: initialData
      ? {
          title: initialData.title,
          slug: initialData.slug,
          categoryId: initialData.categoryId,
          author: initialData.author,
          content: initialData.content,
          shortDescription: initialData.shortDescription,
          coverImage: initialData.coverImage,
          featuredImage: initialData.featuredImage,
          readingTime: initialData.readingTime,
          seoTitle: initialData.seoTitle,
          seoDescription: initialData.seoDescription,
        }
      : {
          title: '',
          slug: '',
          categoryId: categories[0]?.id || '',
          author: 'Admin',
          content: '',
          shortDescription: '',
          coverImage: '',
          featuredImage: '',
          readingTime: 5,
          seoTitle: '',
          seoDescription: '',
        },
  });

  const watchedCoverImage = watch('coverImage');
  const watchedContent = watch('content') || '';

  const embeddedImages = useMemo(
    () => extractMarkdownImages(watchedContent),
    [watchedContent]
  );

  const { ref: contentRegisterRef, ...contentRegisterRest } = register('content');

  async function uploadImageToR2(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'image');

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });
    const result = await response.json();
    if (!response.ok || !result.url) {
      throw new Error(result.error || 'Image upload failed.');
    }
    return result.url as string;
  }

  const insertAtCursor = (snippet: string, wrapSuffix = '') => {
    const textarea = contentTextareaRef.current;
    const current = watchedContent;

    if (!textarea) {
      const sep = current && !current.endsWith('\n') ? '\n\n' : '';
      setValue('content', `${current}${sep}${snippet}${wrapSuffix}`, {
        shouldDirty: true,
        shouldValidate: true,
      });
      return;
    }

    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const selected = current.slice(start, end);

    const insertion = wrapSuffix
      ? `${snippet}${selected || 'text'}${wrapSuffix}`
      : snippet;

    const nextValue = current.slice(0, start) + insertion + current.slice(end);
    setValue('content', nextValue, { shouldDirty: true, shouldValidate: true });

    requestAnimationFrame(() => {
      textarea.focus();
      const nextPos = start + insertion.length;
      textarea.setSelectionRange(nextPos, nextPos);
    });
  };

  const insertLinePrefix = (prefix: string) => {
    const textarea = contentTextareaRef.current;
    const current = watchedContent;
    if (!textarea) {
      insertAtCursor(`${prefix}Heading`);
      return;
    }

    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || 'Section text';
    const needsLeadingNewline = start > 0 && current[start - 1] !== '\n' ? '\n' : '';
    const insertion = `${needsLeadingNewline}${prefix}${selected}\n`;
    const nextValue = current.slice(0, start) + insertion + current.slice(end);

    setValue('content', nextValue, { shouldDirty: true, shouldValidate: true });
    requestAnimationFrame(() => {
      textarea.focus();
      const nextPos = start + insertion.length;
      textarea.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadState((prev) => ({ ...prev, cover: true }));
    setError(null);

    try {
      const url = await uploadImageToR2(file);
      setValue('coverImage', url, { shouldDirty: true, shouldValidate: true });
    } catch (err: any) {
      console.error('Cover upload failed:', err);
      setError(`Cover upload failed: ${err.message}`);
    } finally {
      setUploadState((prev) => ({ ...prev, cover: false }));
      e.target.value = '';
    }
  };

  const handleInlineImageFile = async (file: File, customCaption?: string) => {
    setUploadState((prev) => ({ ...prev, inline: true }));
    setError(null);

    try {
      const url = await uploadImageToR2(file);
      const cleanAlt =
        customCaption?.trim() ||
        file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim() ||
        'Article visual';

      const current = watchedContent;
      const start = contentTextareaRef.current?.selectionStart ?? current.length;
      const before = start > 0 && !current.slice(0, start).endsWith('\n\n')
        ? current.slice(0, start).endsWith('\n')
          ? '\n'
          : '\n\n'
        : '';

      insertAtCursor(`${before}![${cleanAlt}](${url})\n\n`);
      setEditorTab('write');
    } catch (err: any) {
      console.error('Inline image upload failed:', err);
      setError(`Inline image upload failed: ${err.message}`);
    } finally {
      setUploadState((prev) => ({ ...prev, inline: false }));
    }
  };

  const handleInlineImageInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      await handleInlineImageFile(file);
    }
    e.target.value = '';
  };

  const handleRelatedImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadState((prev) => ({ ...prev, related: true }));
    setError(null);

    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadImageToR2(file);
        uploadedUrls.push(url);
      }

      const nextList = [...relatedImages, ...uploadedUrls];
      setRelatedImages(nextList);
      setValue('featuredImage', serializeBlogGalleryImages(nextList), { shouldDirty: true });
    } catch (err: any) {
      console.error('Related image upload failed:', err);
      setError(`Related image upload failed: ${err.message}`);
    } finally {
      setUploadState((prev) => ({ ...prev, related: false }));
      e.target.value = '';
    }
  };

  const removeRelatedImage = (index: number) => {
    const nextList = relatedImages.filter((_, idx) => idx !== index);
    setRelatedImages(nextList);
    setValue('featuredImage', serializeBlogGalleryImages(nextList), { shouldDirty: true });
  };

  const removeEmbeddedImage = (rawTag: string) => {
    const updated = watchedContent.replace(rawTag, '').replace(/\n{3,}/g, '\n\n').trim();
    setValue('content', updated, { shouldDirty: true, shouldValidate: true });
  };

  const handleEditorPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await handleInlineImageFile(file, 'Article visual');
        }
      }
    }
  };

  const handleEditorDrop = async (e: React.DragEvent<HTMLTextAreaElement>) => {
    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    e.preventDefault();
    for (const file of imageFiles) {
      await handleInlineImageFile(file);
    }
  };

  const onSubmit = async (data: BlogPostInput) => {
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await onSubmitAction({
        ...data,
        featuredImage: serializeBlogGalleryImages(relatedImages),
      });
      if (res.success) {
        router.push('/admin/dashboard/blog');
        router.refresh();
      } else {
        setError(res.error || 'Failed to publish blog post.');
        setIsSubmitting(false);
      }
    } catch (err) {
      setError('An unexpected error occurred.');
      setIsSubmitting(false);
    }
  };

  const selectOptions = categories.map((cat) => ({
    label: cat.name,
    value: cat.id,
  }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 font-sans max-w-5xl">
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm font-medium text-red-700 border border-red-100 font-sans">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-12 items-start">
        {/* Left Column: Post Details & Rich Content Editor */}
        <div className="md:col-span-8 space-y-6">
          <Card>
            <div className="space-y-4">
              <h2 className="font-serif text-lg font-bold border-b border-zinc-100 pb-2">Article Details</h2>

              <Input
                {...register('title')}
                label="Article Title *"
                error={errors.title?.message}
                disabled={isSubmitting}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  {...register('author')}
                  label="Author *"
                  error={errors.author?.message}
                  disabled={isSubmitting}
                />

                <Select
                  {...register('categoryId')}
                  label="Category *"
                  options={selectOptions}
                  error={errors.categoryId?.message}
                  disabled={isSubmitting}
                  placeholder="Select blog category"
                />
              </div>

              <Textarea
                {...register('shortDescription')}
                label="Short Description *"
                rows={3}
                error={errors.shortDescription?.message}
                disabled={isSubmitting}
              />

              {/* Rich Article Content Editor with Inline Image Upload */}
              <div className="w-full space-y-2 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Article Content *
                  </label>
                  <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditorTab('write')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                        editorTab === 'write'
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('preview')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                        editorTab === 'preview'
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Live Preview
                    </button>
                  </div>
                </div>

                {editorTab === 'write' ? (
                  <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white focus-within:ring-2 focus-within:ring-zinc-400">
                    {/* Formatting & Image Toolbar */}
                    <div className="flex flex-wrap items-center gap-1 border-b border-zinc-100 bg-zinc-50/80 px-2.5 py-2">
                      <button
                        type="button"
                        title="Section Heading (H2)"
                        onClick={() => insertLinePrefix('## ')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <Heading2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Subheading (H3)"
                        onClick={() => insertLinePrefix('### ')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <Heading3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Bold"
                        onClick={() => insertAtCursor('**', '**')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <Bold className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Italic"
                        onClick={() => insertAtCursor('*', '*')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <Italic className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Bullet List"
                        onClick={() => insertLinePrefix('- ')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <List className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Blockquote"
                        onClick={() => insertLinePrefix('> ')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <Quote className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Insert Link"
                        onClick={() => insertAtCursor('[', '](https://)')}
                        className="rounded-md p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900"
                      >
                        <Link2 className="h-4 w-4" />
                      </button>

                      <div className="mx-1 h-5 w-px bg-zinc-200" />

                      <button
                        type="button"
                        onClick={() => inlineImageInputRef.current?.click()}
                        disabled={uploadState.inline || isSubmitting}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60"
                      >
                        {uploadState.inline ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5" />
                        )}
                        <span>{uploadState.inline ? 'Uploading Image...' : 'Insert Image'}</span>
                      </button>
                      <input
                        ref={inlineImageInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleInlineImageInputChange}
                        disabled={uploadState.inline || isSubmitting}
                      />
                    </div>

                    {/* Textarea */}
                    <textarea
                      ref={(el) => {
                        contentRegisterRef(el);
                        contentTextareaRef.current = el;
                      }}
                      {...contentRegisterRest}
                      rows={16}
                      onPaste={handleEditorPaste}
                      onDrop={handleEditorDrop}
                      placeholder="Write your article here... Click 'Insert Image' above (or paste / drag & drop an image) to place images anywhere inside your post."
                      disabled={isSubmitting}
                      className="w-full resize-y border-0 bg-white p-4 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                    />

                    <div className="border-t border-zinc-100 bg-zinc-50/50 px-3 py-1.5 text-[11px] text-zinc-400">
                      Supports Markdown headings, links, and inline images uploaded directly to Cloudflare R2.
                    </div>
                  </div>
                ) : (
                  <div className="min-h-[340px] rounded-xl border border-zinc-200 bg-[#FCFBF9] p-6">
                    {watchedContent.trim() ? (
                      <BlogArticleContent content={watchedContent} />
                    ) : (
                      <p className="text-sm text-zinc-400 italic">
                        Nothing to preview yet. Switch to Write mode to draft your article and insert images.
                      </p>
                    )}
                  </div>
                )}

                {errors.content && (
                  <p className="text-xs font-medium text-red-500">{errors.content.message}</p>
                )}

                {/* Embedded Images Overview */}
                {embeddedImages.length > 0 && (
                  <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Images Embedded Inside Article ({embeddedImages.length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {embeddedImages.map((img, idx) => (
                        <div
                          key={img.url + idx}
                          className="group relative aspect-[16/10] overflow-hidden rounded-lg border border-zinc-200 bg-white"
                        >
                          <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeEmbeddedImage(img.raw)}
                            title="Remove image from article"
                            className="absolute top-1 right-1 rounded-md bg-red-600 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Cover, Related Blog Images & SEO */}
        <div className="md:col-span-4 space-y-6">
          <Card>
            <div className="space-y-5">
              <h2 className="font-serif text-lg font-bold border-b border-zinc-100 pb-2">Media & Images</h2>

              {/* Cover Image Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Cover Image * (Main Banner)
                </label>
                <div className="space-y-2">
                  <label className="flex h-10 cursor-pointer items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-white px-4 text-xs font-semibold hover:bg-zinc-50 dark:border-zinc-700">
                    <Upload className="mr-2 h-4 w-4 text-zinc-400" />
                    <span>{uploadState.cover ? 'Uploading WebP...' : 'Choose Cover Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleCoverUpload}
                      disabled={uploadState.cover || isSubmitting}
                    />
                  </label>
                  {watchedCoverImage && (
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-zinc-200 shadow-sm">
                      <img src={watchedCoverImage} alt="Cover preview" className="h-full w-full object-cover" />
                    </div>
                  )}
                </div>
                {errors.coverImage && (
                  <p className="text-xs text-red-500 font-medium">{errors.coverImage.message}</p>
                )}
              </div>

              {/* Related Blog Images Gallery Upload */}
              <div className="space-y-2 pt-3 border-t border-zinc-100">
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Related Blog Images (Optional Gallery)
                </label>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  Upload additional images related to this post. Readers can view them while reading, or insert any image directly into the text.
                </p>

                <label className="flex h-10 w-full cursor-pointer items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-white px-4 text-xs font-semibold hover:bg-zinc-50 dark:border-zinc-700">
                  <Plus className="mr-2 h-4 w-4 text-zinc-400" />
                  <span>{uploadState.related ? 'Uploading Images...' : 'Add Related Images'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleRelatedImagesUpload}
                    disabled={uploadState.related || isSubmitting}
                  />
                </label>

                {relatedImages.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    {relatedImages.map((url, index) => (
                      <div
                        key={url + index}
                        className="group relative aspect-[16/10] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 shadow-sm"
                      >
                        <img src={url} alt={`Related visual ${index + 1}`} className="h-full w-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/60 p-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => {
                              insertAtCursor(`\n\n![Related image](${url})\n\n`);
                              setEditorTab('write');
                            }}
                            title="Insert into article body"
                            className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-zinc-900 hover:bg-zinc-100"
                          >
                            <CornerDownLeft className="h-2.5 w-2.5" />
                            Insert
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRelatedImage(index)}
                            title="Remove related image"
                            className="rounded bg-red-600 p-1 text-white hover:bg-red-700"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reading Time */}
              <div className="pt-2 border-t border-zinc-100">
                <Input
                  {...register('readingTime')}
                  label="Est. Reading Time (mins) *"
                  type="number"
                  error={errors.readingTime?.message}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          </Card>

          <Card>
            <div className="space-y-4">
              <h2 className="font-serif text-lg font-bold border-b border-zinc-100 pb-2">SEO Optimizations</h2>

              <Input
                {...register('slug')}
                label="Custom URL Slug (Optional)"
                placeholder="e.g. how-to-build-wealth"
                error={errors.slug?.message}
                disabled={isSubmitting}
              />

              <Input
                {...register('seoTitle')}
                label="SEO Meta Title"
                placeholder="Keep under 70 characters"
                error={errors.seoTitle?.message}
                disabled={isSubmitting}
              />

              <Textarea
                {...register('seoDescription')}
                label="SEO Meta Description"
                placeholder="Keep under 160 characters"
                rows={3}
                error={errors.seoDescription?.message}
                disabled={isSubmitting}
              />
            </div>
          </Card>

          <Button type="submit" className="w-full h-12" isLoading={isSubmitting}>
            {initialData ? 'Update Blog Article' : 'Publish Blog Article'}
          </Button>
        </div>
      </div>
    </form>
  );
}
