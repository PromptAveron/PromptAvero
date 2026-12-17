import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, BookOpenText, Lightbulb, Sparkles, Target } from 'lucide-react'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { JsonLd } from '@/components/json-ld'
import { PromptGrid } from '@/components/prompt-card'
import { ProductPurchaseLink } from '@/components/product-purchase-link'
import { PromptGallery } from '@/components/prompt/prompt-gallery'
import { PromptLikeButton } from '@/components/prompt/prompt-like-button'
import { PromptTextPanel } from '@/components/prompt/prompt-text-panel'
import { ShareActions } from '@/components/prompt/share-actions'
import { SectionHeading } from '@/components/section-heading'
import { btn } from '@/lib/button-styles'
import { getPrimaryPublicImage, getPublicContent, getRelatedPublicPrompts, toPublicSummary } from '@/lib/public-content'
import { tagLabel } from '@/lib/content'
import { formatDate } from '@/lib/format'
import { calculateProductPrice, formatProductPrice, normalizeProductPromotionSettings } from '@/lib/product-promotion'
import { getPublicSiteSettings } from '@/lib/public-settings'
import { buildMetadata, categoryPath, promptCanonical, promptJsonLd, promptPath } from '@/lib/seo'

export const dynamic = 'force-static'

export async function generateStaticParams() {
  const content = await getPublicContent()
  return content.prompts.map(({ slug }) => ({ slug }))
}

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const content = await getPublicContent()
  const prompt = content.prompts.find((item) => item.slug === slug)
  if (!prompt) return {}
  const primary = getPrimaryPublicImage(prompt)
  const metadata = buildMetadata({
    title: prompt.seoTitle ?? `${prompt.title} — AI Image Prompt`,
    description: prompt.seoDescription ?? prompt.shortDescription,
    path: promptPath(prompt.slug),
    image: { src: primary.src, alt: primary.alt, width: primary.width, height: primary.height },
    type: 'article',
  })
  return {
    ...metadata,
    alternates: { canonical: promptCanonical(prompt) },
    openGraph: {
      ...metadata.openGraph,
      ...(prompt.ogTitle ? { title: prompt.ogTitle } : {}),
      ...(prompt.ogDescription ? { description: prompt.ogDescription } : {}),
      ...(prompt.ogImageUrl ? { images: [prompt.ogImageUrl] } : {}),
    },
    twitter: {
      ...metadata.twitter,
      ...(prompt.ogTitle ? { title: prompt.ogTitle } : {}),
      ...(prompt.ogDescription ? { description: prompt.ogDescription } : {}),
      ...(prompt.ogImageUrl ? { images: [prompt.ogImageUrl] } : {}),
    },
    ...(prompt.indexingPreference === 'noindex' ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function PromptPage({ params }: { params: Params }) {
  const { slug } = await params
  const [content, publicSettings] = await Promise.all([getPublicContent(), getPublicSiteSettings()])
  const productSettings = publicSettings.product_promotion ?? normalizeProductPromotionSettings()
  const productPrice = calculateProductPrice(productSettings)
  const prompt = content.prompts.find((item) => item.slug === slug)
  if (!prompt) notFound()
  const category = content.categories.find((item) => item.slug === prompt.categorySlug)
  const related = getRelatedPublicPrompts(content, prompt, 6)
  const canonical = promptCanonical(prompt)
  const assignedCategory = prompt.assignedCategorySlug
    ? content.categories.find((item) => item.slug === prompt.assignedCategorySlug)
    : undefined

  const details: { label: string; value: string }[] = [
    { label: 'Category', value: category?.name ?? '' },
    { label: 'Assigned category', value: assignedCategory?.name ?? '' },
    { label: 'Art style', value: prompt.imageStyle ?? '' },
    { label: 'Intended use case', value: prompt.promptType ?? '' },
    { label: 'Aspect ratio', value: prompt.aspectRatio || 'Not specified' },
    { label: 'Camera & Shot Type', value: prompt.cameraShotType ?? '' },
    { label: 'AI Model', value: prompt.aiModel ?? '' },
    ...Object.entries(prompt.generationSettings ?? {}).map(([label, value]) => ({
      label,
      value: String(value),
    })),
  ].filter((item) => item.value)

  return (
    <div className="container-page py-8 sm:py-12">
      <JsonLd data={promptJsonLd(prompt, category)} />
      <Breadcrumbs
        crumbs={[
          { name: 'Home', href: '/' },
          { name: 'Categories', href: '/category/' },
          ...(category ? [{ name: category.name, href: categoryPath(category.slug) }] : []),
          { name: prompt.title, href: promptPath(prompt.slug) },
        ]}
      />

      <div className="mt-6 grid gap-8 min-[56rem]:grid-cols-2 xl:gap-12">
        <div className="min-[56rem]:sticky min-[56rem]:top-24 min-[56rem]:self-start">
          <PromptGallery slug={prompt.slug} title={prompt.title} images={prompt.images} />
        </div>

        <article className="min-w-0">
          {category ? (
            <Link
              href={categoryPath(category.slug)}
              className="text-sm font-medium text-brand-text hover:underline"
            >
              {category.name}
            </Link>
          ) : null}
          <h1 className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl">{prompt.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">{prompt.shortDescription}</p>

          <div className="mt-5 flex justify-center">
            <section
              aria-labelledby="prompt-pack-heading"
              className="relative isolate w-full max-w-sm overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-brand-soft via-card to-background p-5 text-foreground shadow-lg sm:p-6"
            >
                <div
                  aria-hidden="true"
                  className="absolute -right-8 -top-8 size-28 rounded-full bg-primary/15 blur-2xl"
                />
                <div className="relative">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-text">
                      A creative toolkit
                    </p>
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
                      <Sparkles className="size-5" aria-hidden="true" />
                    </span>
                  </div>
                  <h2 id="prompt-pack-heading" className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">
                    111 AI Image Prompts Pack
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Explore 111 prompts across 11 creative categories in a convenient digital PDF.
                  </p>
                  <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    {productPrice.discountPercentage > 0 ? (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatProductPrice(productPrice.originalPriceCents)}
                      </span>
                    ) : null}
                    <span className="text-3xl font-bold tracking-tight">
                      {formatProductPrice(productPrice.currentPriceCents)}
                    </span>
                    {productPrice.discountPercentage > 0 ? (
                      <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground">
                        {productPrice.discountPercentage}% off
                      </span>
                    ) : null}
                  </div>
                  <ProductPurchaseLink
                    href={productSettings.gumroadUrl}
                    aria-label="Get the 111 AI Image Prompts Pack on Gumroad"
                    className="mt-5 h-12 w-full gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    Get the Prompt Pack
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </ProductPurchaseLink>
                </div>
            </section>
          </div>

          <div className="mt-6">
            <PromptTextPanel
              promptId={prompt.id}
              promptSlug={prompt.slug}
              promptText={prompt.promptText}
              initialCopyCount={prompt.copyCount ?? 0}
              engagementEnabled={prompt.engagementEnabled ?? false}
            />
          </div>
          <div className="mt-5 flex flex-wrap items-start gap-2 sm:gap-3">
            <PromptLikeButton
              promptId={prompt.id}
              slug={prompt.slug}
              initialCount={prompt.likeCount ?? 0}
              enabled={prompt.engagementEnabled ?? false}
              variant="detail"
              className="h-10 w-[5.75rem] gap-1 px-1.5 text-[11px] sm:h-12 sm:w-40 sm:gap-1.5 sm:px-5 sm:text-sm"
            />
            <ShareActions url={canonical} title={prompt.title} />
          </div>
          {details.length > 0 ? (
            <section aria-labelledby="details-heading" className="mt-8">
              <h2 id="details-heading" className="text-sm font-semibold">Prompt details</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 rounded-2xl border border-border bg-card p-4 text-xs sm:p-5">
                {details.map((item) => (
                  <div key={item.label} className="min-w-0">
                    <dt className="text-muted-foreground">{item.label}</dt>
                    <dd className="mt-0.5 break-words font-medium text-foreground">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {prompt.tags.length > 0 ? (
            <section aria-labelledby="tags-heading" className="mt-6">
              <h2 id="tags-heading" className="text-sm font-semibold">Tags</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {prompt.tags.map((tag) => (
                  <li key={tag}>
                    <Link
                      href={`/prompts/?tag=${encodeURIComponent(tag)}`}
                      className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand-text hover:bg-primary hover:text-primary-foreground"
                    >
                      {tagLabel(tag)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Published <time dateTime={prompt.publishedAt}>{formatDate(prompt.publishedAt)}</time>
            </p>
            <Link href="/prompts/" className={btn({ variant: 'ghost', size: 'sm', className: '-mr-2' })}>
              <ArrowLeft aria-hidden="true" />
              Back to Explore
            </Link>
          </div>
        </article>
      </div>

      {prompt.instructions || prompt.personalizationTips || prompt.expectedResult ? (
        <section aria-labelledby="usage-heading" className="mt-12">
          <h2 id="usage-heading" className="text-lg font-semibold">Using this prompt</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {prompt.instructions ? (
              <article className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                    <BookOpenText className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold">Instructions</h3>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{prompt.instructions}</p>
              </article>
            ) : null}
            {prompt.personalizationTips ? (
              <article className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-300">
                    <Lightbulb className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold">Personalization tips</h3>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{prompt.personalizationTips}</p>
              </article>
            ) : null}
            {prompt.expectedResult ? (
              <article className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    <Target className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold">Expected result</h3>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{prompt.expectedResult}</p>
              </article>
            ) : null}
          </div>
        </section>
      ) : null}

      {prompt.faqs && prompt.faqs.length > 0 ? (
        <section aria-labelledby="faq-heading" className="mt-12">
          <h2 id="faq-heading" className="text-lg font-semibold">Frequently asked questions</h2>
          <div className="mt-5 divide-y divide-border rounded-2xl border border-border bg-card px-5">
            {prompt.faqs.map((faq, index) => (
              <details key={`${faq.question}-${index}`} className="group py-4">
                <summary className="cursor-pointer list-none pr-8 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex w-full items-center justify-between gap-4">
                    {faq.question}
                    <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="mt-20">
          <SectionHeading id="related-heading" title="Related prompts" />
          <PromptGrid prompts={related.map((item) => toPublicSummary(item, content.categories))} />
        </section>
      ) : null}
    </div>
  )
}
