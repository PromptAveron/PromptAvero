'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Eye,
  ImagePlus,
  X,
} from 'lucide-react'
import { BlogContentEditor } from '@/components/admin/blog-content-editor'
import { MediaLibraryPicker, type MediaAsset } from '@/components/admin/media-library'
import { ArticleContent } from '@/components/blog/article-content'

type BlogCategory = { id: string; name: string }
type SaveAction = (formData: FormData) => Promise<void>

const fieldClass = 'mt-2 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100'
const labelClass = 'block text-xs font-semibold text-slate-700'

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function BlogPostForm({
  action,
  categories,
  author,
}: {
  action: SaveAction
  categories: BlogCategory[]
  author: string
}) {
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [excerpt, setExcerpt] = useState('')
  const [content, setContent] = useState('')
  const [contentError, setContentError] = useState('')
  const [status, setStatus] = useState('draft')
  const [imageUrl, setImageUrl] = useState('')
  const [imageAlt, setImageAlt] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)

  const readableContent = content
    .replace(/:::prompt-item\n[\s\S]*?prompt:\n([\s\S]*?)\n:::/g, '$1')
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>|[#*_~`>|]/g, ' ')
  const wordCount = readableContent.trim().split(/\s+/).filter(Boolean).length
  const readingTime = Math.max(1, Math.ceil(wordCount / 220))

  function selectFeaturedImage(asset: MediaAsset) {
    setImageUrl(asset.url)
    setImageAlt(asset.alt_text || asset.title)
  }

  return (
    <>
      <form
        action={action}
        onSubmitCapture={(event) => {
          if (!content.trim()) {
            event.preventDefault()
            setContentError('Add article content or a completed prompt block before saving.')
          }
        }}
        className="mx-auto max-w-7xl"
      >
        <input type="hidden" name="id" value="" />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/admin/blog/" className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
              <ArrowLeft size={14} aria-hidden="true" /> Back to blog posts
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Create a new post</h1>
            <p className="mt-1 text-sm text-slate-500">Write, optimize, and publish a new blog post.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Unsaved changes
            </span>
            <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Eye size={15} aria-hidden="true" /> Preview
            </button>
            <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700">
              {status === 'published' ? 'Publish Post' : 'Save Draft'}
            </button>
          </div>
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <label className={labelClass} htmlFor="post-title">Post title <span className="text-rose-600">*</span></label>
              <input
                id="post-title"
                name="title"
                required
                value={title}
                onChange={(event) => {
                  const value = event.target.value
                  setTitle(value)
                  if (!slugEdited) setSlug(makeSlug(value))
                }}
                placeholder="Write a clear, compelling title"
                className="mt-2 h-12 w-full rounded-lg border border-slate-300 px-4 text-lg font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-5">
                <label className={labelClass} htmlFor="post-slug">URL slug <span className="text-rose-600">*</span></label>
                <div className="mt-2 flex h-10 items-center overflow-hidden rounded-lg border border-slate-300 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100">
                  <span className="whitespace-nowrap border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">/blog/</span>
                  <input
                    id="post-slug"
                    name="slug"
                    required
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    value={slug}
                    onChange={(event) => {
                      setSlug(event.target.value)
                      setSlugEdited(true)
                    }}
                    className="h-full min-w-0 flex-1 px-3 text-sm text-slate-900 focus:outline-none"
                    placeholder="your-post-url"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">Use lowercase letters, numbers, and hyphens.</p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <label className={labelClass} htmlFor="post-excerpt">Excerpt</label>
              <textarea
                id="post-excerpt"
                name="excerpt"
                maxLength={500}
                rows={3}
                value={excerpt}
                onChange={(event) => setExcerpt(event.target.value)}
                placeholder="Short summary for cards and previews"
                className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-3 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <p className="mt-1 text-[11px] text-slate-500">{excerpt.length} / 500 characters</p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">Content</h2>
                <p className="text-[11px] text-slate-500">Use the prompt block toolbar button for prompts readers can copy.</p>
              </div>
              <BlogContentEditor richText onContentChange={(value) => { setContent(value); setContentError('') }} />
              {contentError ? <p role="alert" className="mt-2 text-xs text-rose-700">{contentError}</p> : null}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span>{wordCount.toLocaleString()} words</span>
                <span className="inline-flex items-center gap-1"><Clock3 size={13} aria-hidden="true" /> Estimated read: {readingTime} min</span>
              </div>
            </section>
          </div>

          <aside className="space-y-5">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">Publish</h2>
              <label className={`${labelClass} mt-4`} htmlFor="post-status">Status</label>
              <select id="post-status" name="status" value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
              <label className={`${labelClass} mt-4`} htmlFor="post-category">Category</label>
              <select id="post-category" name="category_id" defaultValue="" className={fieldClass}>
                <option value="">Select a category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              <div className="mt-4">
                <p className={labelClass}>Author</p>
                <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">{author}</p>
              </div>
              <label className={`${labelClass} mt-4`} htmlFor="post-publish-date">Publish date</label>
              <input id="post-publish-date" name="publish_date" type="datetime-local" className={fieldClass} />
              <label className={`${labelClass} mt-4`} htmlFor="post-reading-time">Reading time override</label>
              <input id="post-reading-time" name="reading_time_override" type="number" min="1" placeholder={`${readingTime} min (automatic)`} className={fieldClass} />
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">Featured image</h2>
                {imageUrl ? <button type="button" onClick={() => setImageUrl('')} className="text-xs font-medium text-rose-700 hover:underline">Remove</button> : null}
              </div>
              <input type="hidden" name="featured_image_url" value={imageUrl} />
              {imageUrl ? (
                <div role="img" aria-label={imageAlt || 'Featured image preview'} className="mt-3 aspect-video w-full rounded-lg border border-slate-200 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${imageUrl.replace(/"/g, '%22')}")` }} />
              ) : (
                <MediaLibraryPicker
                  onSelect={(assets) => { if (assets[0]) selectFeaturedImage(assets[0]) }}
                  accept="image/jpeg,image/png,image/webp"
                  allowedTypes={['image/jpeg', 'image/png', 'image/webp']}
                  maxFileSizeBytes={4 * 1024 * 1024}
                  triggerLabel="Choose featured image from media library"
                  triggerClassName="mt-3 flex min-h-32 w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 text-center hover:border-indigo-400 hover:bg-indigo-50/40"
                >
                  <ImagePlus size={22} className="mb-2 text-slate-400" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-700">Choose or upload an image</span>
                  <span className="mt-1 text-[10px] text-slate-500">JPEG, PNG, or WebP · max 4 MB</span>
                </MediaLibraryPicker>
              )}
              <label className={`${labelClass} mt-4`} htmlFor="post-image-alt">Image alt text</label>
              <input id="post-image-alt" name="featured_image_alt" value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} placeholder="Describe the image" className={fieldClass} />
              {imageUrl ? (
                <MediaLibraryPicker
                  onSelect={(assets) => { if (assets[0]) selectFeaturedImage(assets[0]) }}
                  accept="image/jpeg,image/png,image/webp"
                  allowedTypes={['image/jpeg', 'image/png', 'image/webp']}
                  maxFileSizeBytes={4 * 1024 * 1024}
                  triggerLabel="Choose another featured image from media library"
                  triggerClassName="mt-3 inline-flex items-center gap-2 text-xs font-medium text-indigo-700 hover:text-indigo-900"
                >
                  <ImagePlus size={14} aria-hidden="true" /> Choose another image
                </MediaLibraryPicker>
              ) : null}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <label className={labelClass} htmlFor="post-tags">Tags</label>
              <input id="post-tags" name="tags" placeholder="guides, prompts, AI" className={fieldClass} />
              <p className="mt-1.5 text-[11px] text-slate-500">Separate tags with commas.</p>
            </section>

            <details className="group rounded-xl border border-slate-200 bg-white shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-bold text-slate-900">
                SEO settings <span className="text-xs font-normal text-slate-500 group-open:hidden">Optional</span>
              </summary>
              <div className="space-y-4 border-t border-slate-100 px-5 py-4">
                <label className={labelClass} htmlFor="post-seo-title">SEO title<input id="post-seo-title" name="seo_title" maxLength={70} placeholder="Search result title" className={fieldClass} /></label>
                <label className={labelClass} htmlFor="post-meta-description">Meta description<textarea id="post-meta-description" name="meta_description" rows={4} maxLength={320} placeholder="Describe this post for search results" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" /></label>
                <p className="text-[11px] text-slate-500">A concise title and description help search engines understand this post.</p>
              </div>
            </details>

            <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-900">
              <div className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" /><p>Changes are saved when you submit this post. Choose Draft to keep it unpublished.</p></div>
            </div>
          </aside>
        </div>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <Link href="/admin/blog/" className="text-sm font-medium text-slate-600 hover:text-slate-900">Cancel</Link>
          <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700">
            {status === 'published' ? 'Publish Post' : 'Save Draft'}
          </button>
        </footer>
      </form>

      {previewOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreviewOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="post-preview-title" className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <header className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
              <div><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Post preview</p><h2 id="post-preview-title" className="mt-1 text-lg font-bold text-slate-900">{title || 'Untitled post'}</h2></div>
              <button type="button" onClick={() => setPreviewOpen(false)} aria-label="Close preview" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </header>
            <div className="px-6 py-7 sm:px-10">
              {imageUrl ? <div role="img" aria-label={imageAlt || 'Featured image preview'} className="mb-6 aspect-video rounded-xl bg-cover bg-center" style={{ backgroundImage: `url("${imageUrl.replace(/"/g, '%22')}")` }} /> : null}
              <p className="text-xs text-slate-500">{author} · {readingTime} min read</p>
              <h1 className="mt-3 text-3xl font-bold text-slate-900">{title || 'Your post title will appear here'}</h1>
              <p className="mt-4 text-base leading-7 text-slate-600">{excerpt || 'Add an excerpt to see the summary displayed here.'}</p>
              <div className="mt-7 border-t border-slate-100 pt-6">
                <ArticleContent content={content || 'Your article content will appear here.'} />
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}
