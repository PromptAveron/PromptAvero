import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArticleContent } from '@/components/blog/article-content'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { JsonLd } from '@/components/json-ld'
import { ShareActions } from '@/components/prompt/share-actions'
import { blogContentText, getBlogReadingTime, getPublicBlogPost, getRelatedBlogPosts } from '@/lib/blog-content'
import { extractFaqs } from '@/lib/blog-markdown'
import { absoluteUrl, buildMetadata, breadcrumbJsonLd } from '@/lib/seo'
import { formatDate } from '@/lib/format'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPublicBlogPost(slug)
  if (!post) return { title: 'Article not found' }
  return buildMetadata({
    title: post.seo_title || post.title,
    description: post.meta_description || post.excerpt || `${post.title} — practical AI prompt guidance from PromptAvero.`,
    path: `/blog/${post.slug}/`,
    ...(post.featured_image_url ? { image: { src: post.featured_image_url, alt: post.featured_image_alt || post.title } } : {}),
    type: 'article',
  })
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params
  const post = await getPublicBlogPost(slug)
  if (!post) notFound()
  const [related, content] = await Promise.all([
    getRelatedBlogPosts(post),
    Promise.resolve(blogContentText(post.content)),
  ])
  const faqs = extractFaqs(content)
  const publishedAt = post.publish_date ?? post.created_at
  const modifiedAt = post.updated_at || publishedAt
  const canonical = absoluteUrl(`/blog/${post.slug}/`)
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: post.meta_description || post.excerpt || '',
      image: post.featured_image_url ? [absoluteUrl(post.featured_image_url)] : undefined,
      datePublished: publishedAt,
      dateModified: modifiedAt,
      author: { '@type': 'Organization', name: 'PromptAvero Editorial' },
      publisher: { '@type': 'Organization', name: 'PromptAvero' },
      mainEntityOfPage: canonical,
      keywords: post.tags.join(', '),
    },
    breadcrumbJsonLd([
      { name: 'Home', href: '/' },
      { name: 'Blog', href: '/blog/' },
      { name: post.title, href: `/blog/${post.slug}/` },
    ]),
    ...(faqs.length ? [{
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    }] : []),
  ]

  return (
    <div className="container-page py-8 sm:py-12">
      <JsonLd data={structuredData} />
      <Breadcrumbs crumbs={[
        { name: 'Home', href: '/' },
        { name: 'Blog', href: '/blog/' },
        { name: post.title, href: `/blog/${post.slug}/` },
      ]} />
      <article className="mx-auto mt-6 max-w-5xl">
        <header className="mx-auto max-w-3xl">
          <Link href="/blog/" className="text-sm font-medium text-brand-text hover:underline">← Back to guides</Link>
          <p className="mt-6"><Link href={`/blog/?category=${encodeURIComponent(post.category_id ?? '')}`} className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text">{post.category_name}</Link></p>
          <h1 className="mt-4 text-3xl font-semibold leading-tight sm:text-5xl">{post.title}</h1>
          {post.excerpt ? <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p> : null}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span>By PromptAvero Editorial</span>
            <time dateTime={publishedAt}>{formatDate(publishedAt)}</time>
            {modifiedAt !== publishedAt ? <span>Updated {formatDate(modifiedAt)}</span> : null}
            <span>{getBlogReadingTime(post)} min read</span>
          </div>
          <div className="mt-5"><ShareActions url={canonical} title={post.title} /></div>
        </header>

        {post.featured_image_url ? (
          <figure className="relative mx-auto mt-8 aspect-[16/9] max-w-5xl overflow-hidden rounded-3xl border border-border bg-muted">
            <Image src={post.featured_image_url} alt={post.featured_image_alt || post.title} fill priority sizes="(max-width: 1024px) 100vw, 1024px" className="object-cover" />
          </figure>
        ) : null}

        <div className="mx-auto mt-9 grid max-w-5xl gap-10 lg:grid-cols-[minmax(0,1fr)_250px]">
          <div className="min-w-0">
            <ArticleContent content={content} />
            {post.tags.length ? (
              <ul aria-label="Article topics" className="mt-10 flex flex-wrap gap-2 border-t border-border pt-6">
                {post.tags.map((tag) => <li key={tag}><span className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">{tag}</span></li>)}
              </ul>
            ) : null}
            <aside className="mt-10 rounded-2xl border border-primary/20 bg-brand-soft p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-text">Keep creating</p>
              <h2 className="mt-2 text-xl font-semibold">Find a prompt for your next idea</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Explore the PromptAvero library for ready-to-use visual ideas and creative starting points.</p>
              <Link href="/prompts/" className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover">Explore prompts</Link>
            </aside>
          </div>
          {related.length ? (
            <aside className="h-fit rounded-2xl border border-border bg-card p-4 lg:sticky lg:top-24">
              <h2 className="text-base font-semibold">Related guides</h2>
              <ul className="mt-3 divide-y divide-border">
                {related.map((item) => <li key={item.id} className="py-3 first:pt-0 last:pb-0"><Link href={`/blog/${item.slug}/`} className="text-sm font-medium leading-relaxed hover:text-brand-text">{item.title}</Link><p className="mt-1 text-xs text-muted-foreground">{getBlogReadingTime(item)} min read</p></li>)}
              </ul>
            </aside>
          ) : null}
        </div>
      </article>
    </div>
  )
}
