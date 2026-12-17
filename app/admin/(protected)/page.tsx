import Link from 'next/link'
import { ArrowRight, BookOpen, Folder, FileText, Image, MessageSquare, Star, Text } from 'lucide-react'
import { requireAdmin } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/format'

export default async function AdminDashboard() {
  const { supabase } = await requireAdmin()
  const [
    prompts,
    textPrompts,
    categories,
    blogPosts,
    collections,
    messages,
    reviews,
  ] = await Promise.all([
    supabase.from('prompts').select('id', { count: 'exact', head: true }).neq('status', 'trashed'),
    supabase.from('text_prompts').select('id', { count: 'exact', head: true }),
    supabase.from('categories').select('id', { count: 'exact', head: true }),
    supabase.from('blog_posts').select('id', { count: 'exact', head: true }),
    supabase.from('collections').select('id', { count: 'exact', head: true }),
    supabase.from('messages').select('id', { count: 'exact', head: true }),
    supabase.from('reviews').select('id', { count: 'exact', head: true }),
  ])

  const stats = [
    { label: 'Prompts', value: prompts.count ?? 0, href: '/admin/prompts/', icon: FileText },
    { label: 'Text Prompts', value: textPrompts.count ?? 0, href: '/admin/text-prompts/', icon: Text },
    { label: 'Categories', value: categories.count ?? 0, href: '/admin/categories/', icon: Folder },
    { label: 'Blog Posts', value: blogPosts.count ?? 0, href: '/admin/blog/', icon: BookOpen },
    { label: 'Collections', value: collections.count ?? 0, href: '/admin/collections/', icon: Folder },
    { label: 'Messages', value: messages.count ?? 0, href: '/admin/messages/', icon: MessageSquare },
    { label: 'Reviews', value: reviews.count ?? 0, href: '/admin/reviews/', icon: Star },
  ]

  const { data: recentPrompts } = await supabase
    .from('prompts')
    .select('id,title,slug,status,updated_at')
    .neq('status', 'trashed')
    .order('updated_at', { ascending: false })
    .limit(6)

  const quickLinks = [
    { label: 'Create prompt', description: 'Add a new AI image prompt', href: '/admin/prompts/new/', icon: FileText },
    { label: 'Manage media', description: 'Browse and upload image assets', href: '/admin/media/', icon: Image },
    { label: 'Write blog post', description: 'Create a new journal article', href: '/admin/blog/new/', icon: BookOpen },
    { label: 'Site settings', description: 'Update branding and promotions', href: '/admin/settings/', icon: Folder },
  ]

  return (
    <div className="mx-auto max-w-6xl pt-10 md:pt-0">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Overview</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Dashboard</h1>
        <p className="mt-2 text-sm text-muted-foreground">Manage content, media, and public site settings.</p>
      </header>

      <section aria-label="Content totals" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, href, icon: Icon }) => (
          <Link key={label} href={href} className="group rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40">
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-muted p-2 text-muted-foreground"><Icon size={16} /></span>
              <ArrowRight size={14} className="text-muted-foreground transition-transform group-hover:translate-x-1" />
            </div>
            <p className="mt-5 text-2xl font-semibold">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{label}</p>
          </Link>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold">Recently updated prompts</h2>
            <Link href="/admin/prompts/" className="text-xs text-muted-foreground hover:text-foreground">View all</Link>
          </div>
          <div className="divide-y divide-border">
            {(recentPrompts ?? []).map((prompt) => (
              <Link key={prompt.id} href={`/admin/prompts/${prompt.id}/edit/`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-muted/50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{prompt.title}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">/{prompt.slug}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] capitalize text-muted-foreground">{prompt.status}</p>
                  <time className="mt-1 block text-[10px] text-muted-foreground" dateTime={prompt.updated_at}>{formatDate(prompt.updated_at)}</time>
                </div>
              </Link>
            ))}
            {(recentPrompts ?? []).length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-muted-foreground">No prompts yet.</p>
            ) : null}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Quick actions</h2>
          <div className="mt-4 space-y-2">
            {quickLinks.map(({ label, description, href, icon: Icon }) => (
              <Link key={label} href={href} className="flex items-center gap-3 rounded-md border border-border px-3 py-3 hover:bg-muted/50">
                <span className="rounded-md bg-muted p-2 text-muted-foreground"><Icon size={15} /></span>
                <div className="min-w-0">
                  <p className="text-xs font-medium">{label}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{description}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
