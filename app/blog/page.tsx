import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, Clock3, Search } from 'lucide-react'
import { buildMetadata } from '@/lib/seo'
import { siteConfig } from '@/data/site-config'
import { formatDate } from '@/lib/format'
import { getBlogReadingTime, getPublicBlogCategories, getPublicBlogPosts } from '@/lib/blog-content'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = buildMetadata({
  title: 'AI Prompt Guides and Creative Tutorials',
  description: 'Practical AI prompt guides, copy-ready examples, and clear workflows for image creators.',
  path: '/blog/',
})

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string; view?: string }>
}) {
  const filters = await searchParams
  const page = Math.max(1, Number.parseInt(filters.page ?? '1', 10) || 1)
  const [result, categories] = await Promise.all([
    getPublicBlogPosts({ search: filters.q, category: filters.category, page, pageSize: siteConfig.pageSize }),
    getPublicBlogCategories(),
  ])
  const totalPages = Math.max(1, Math.ceil(result.count / siteConfig.pageSize))
  const featured = page === 1 && !filters.q && !filters.category ? result.posts[0] : undefined
  const articles = featured ? result.posts.slice(1) : result.posts
  const view = filters.view === 'list' ? 'list' : 'grid'
  const urlFor = (values: Record<string, string>) => {
    const params = new URLSearchParams()
    if (filters.q) params.set('q', filters.q)
    if (filters.category) params.set('category', filters.category)
    if (filters.view) params.set('view', filters.view)
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    return `/blog/${params.size ? `?${params.toString()}` : ''}`
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold text-brand-text">PromptAvero Journal</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">AI prompt guides for creators</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Practical workflows, thoughtful prompt examples, and clear advice to help you create with confidence.
        </p>
      </header>

      <section aria-label="Find articles" className="mx-auto mt-8 max-w-5xl rounded-2xl border border-border bg-card p-4 sm:p-5">
        <form action="/blog/" className="flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search articles</span>
            <Search size={17} aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input name="q" type="search" defaultValue={filters.q} placeholder="Search guides and tutorials" className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-sm" />
          </label>
          <label>
            <span className="sr-only">Filter by topic</span>
            <select name="category" defaultValue={filters.category ?? ''} className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm sm:w-56">
              <option value="">All topics</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <button className="h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary-hover">Search articles</button>
        </form>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link href="/blog/" className={`rounded-full px-3 py-1.5 text-xs font-medium ${!filters.category ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>All topics</Link>
            {categories.map((category) => (
              <Link key={category.id} href={urlFor({ category: category.id, page: '' })} className={`rounded-full px-3 py-1.5 text-xs font-medium ${filters.category === category.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>
                {category.name}
              </Link>
            ))}
          </div>
          <div className="flex rounded-lg border border-border p-1 text-xs">
            <Link aria-current={view === 'grid' ? 'page' : undefined} href={urlFor({ view: 'grid' })} className={`rounded-md px-3 py-1.5 ${view === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>Grid</Link>
            <Link aria-current={view === 'list' ? 'page' : undefined} href={urlFor({ view: 'list' })} className={`rounded-md px-3 py-1.5 ${view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>List</Link>
          </div>
        </div>
      </section>

      {featured ? (
        <section className="mx-auto mt-10 max-w-5xl">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Featured guide</h2>
          <article className="grid overflow-hidden rounded-3xl border border-border bg-card shadow-sm md:grid-cols-2">
            <Link href={`/blog/${featured.slug}/`} className="relative block min-h-64 bg-muted">
              {featured.featured_image_url ? <Image src={featured.featured_image_url} alt={featured.featured_image_alt || featured.title} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" /> : <div className="flex h-full min-h-64 items-center justify-center text-muted-foreground"><BookOpen size={42} /></div>}
            </Link>
            <div className="flex flex-col justify-center p-6 sm:p-8">
              <span className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text">{featured.category_name}</span>
              <h2 className="mt-4 text-2xl font-semibold sm:text-3xl"><Link href={`/blog/${featured.slug}/`} className="hover:text-brand-text">{featured.title}</Link></h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">{featured.excerpt || 'Explore this practical guide and put its ideas to work in your next project.'}</p>
              <p className="mt-5 text-xs text-muted-foreground">PromptAvero Editorial · {formatDate(featured.publish_date ?? featured.created_at)} · {getBlogReadingTime(featured)} min read</p>
              <Link href={`/blog/${featured.slug}/`} className="mt-5 inline-flex w-fit items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover">Read guide <span aria-hidden="true">→</span></Link>
            </div>
          </article>
        </section>
      ) : null}

      <section className="mx-auto mt-12 max-w-5xl" aria-labelledby="articles-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><h2 id="articles-heading" className="text-2xl font-semibold">{filters.q || filters.category ? 'Search results' : 'Latest articles'}</h2><p className="mt-1 text-sm text-muted-foreground">{result.count} {result.count === 1 ? 'article' : 'articles'}</p></div>
        </div>
        {articles.length ? (
          <div className={view === 'list' ? 'grid gap-4' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
            {articles.map((post) => (
              <article key={post.id} className={view === 'list' ? 'grid overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-[240px_1fr]' : 'overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-md'}>
                <Link href={`/blog/${post.slug}/`} className={`relative block bg-muted ${view === 'list' ? 'min-h-48' : 'aspect-[16/10]'}`}>
                  {post.featured_image_url ? <Image src={post.featured_image_url} alt={post.featured_image_alt || post.title} fill sizes={view === 'list' ? '240px' : '(max-width: 768px) 100vw, 33vw'} className="object-cover" /> : <div className="flex h-full min-h-40 items-center justify-center text-muted-foreground"><BookOpen size={32} /></div>}
                </Link>
                <div className="p-5">
                  <p className="text-xs font-semibold text-brand-text">{post.category_name}</p>
                  <h3 className="mt-2 text-lg font-semibold leading-snug"><Link href={`/blog/${post.slug}/`} className="hover:text-brand-text">{post.title}</Link></h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>PromptAvero Editorial</span><time dateTime={post.publish_date ?? post.created_at}>{formatDate(post.publish_date ?? post.created_at)}</time><span className="inline-flex items-center gap-1"><Clock3 size={13} />{getBlogReadingTime(post)} min read</span>
                  </div>
                  <Link href={`/blog/${post.slug}/`} className="mt-4 inline-flex text-sm font-semibold text-brand-text hover:underline">Read the guide <span className="ml-1" aria-hidden="true">→</span></Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <BookOpen className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-4 text-lg font-semibold">{result.count ? 'No articles on this page' : 'No published guides yet'}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{result.count ? 'Try another page or reset your filters.' : 'New practical guides will appear here when they are published.'}</p>
            {filters.q || filters.category ? <Link href="/blog/" className="mt-4 inline-flex text-sm font-semibold text-brand-text hover:underline">Clear filters</Link> : null}
          </div>
        )}
        {totalPages > 1 ? (
          <nav aria-label="Article pagination" className="mt-8 flex items-center justify-between text-sm">
            {page > 1 ? <Link href={urlFor({ page: String(page - 1) })} className="rounded-lg border border-border bg-card px-4 py-2">Previous</Link> : <span />}
            <span className="text-muted-foreground">Page {page} of {totalPages}</span>
            {page < totalPages ? <Link href={urlFor({ page: String(page + 1) })} className="rounded-lg border border-border bg-card px-4 py-2">Next</Link> : <span />}
          </nav>
        ) : null}
      </section>
    </div>
  )
}
