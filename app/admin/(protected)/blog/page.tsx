import Link from 'next/link'
import { ConfirmSubmit } from '@/components/admin/confirm-submit'
import { deleteBlogPostAction } from '@/app/admin/actions'
import { requireAdmin } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/format'

export default async function BlogAdminPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; saved?: string; deleted?: string }> }) {
  const filters = await searchParams
  const { supabase } = await requireAdmin()
  let query = supabase.from('blog_posts').select('id,title,slug,excerpt,status,publish_date,views,featured_image_url,updated_at', { count: 'exact' })
  if (filters.q?.trim()) query = query.or(`title.ilike.%${filters.q.trim()}%,slug.ilike.%${filters.q.trim()}%`)
  if (filters.status === 'draft' || filters.status === 'published') query = query.eq('status', filters.status)
  const { data, count, error } = await query.order('updated_at', { ascending: false })
  if (error) throw new Error(`Could not load blog posts: ${error.message}`)
  return (
    <div className="mx-auto max-w-6xl pt-10 md:pt-0">
      {filters.saved ? <p role="status" className="mb-4 rounded-md bg-success/10 px-3 py-2 text-xs text-success">Blog post saved.</p> : null}
      {filters.deleted ? <p role="status" className="mb-4 rounded-md bg-success/10 px-3 py-2 text-xs text-success">Blog post deleted.</p> : null}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Content</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Blog posts</h1>
          <p className="mt-2 text-sm text-muted-foreground">{count ?? 0} posts</p>
        </div>
        <Link href="/admin/blog/new/" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary-hover">
          + New post
        </Link>
      </header>
      <form className="mt-6 grid gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(220px,1fr)_150px_auto]">
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          aria-label="Search blog posts"
          placeholder="Search title or slug"
          className="h-9 rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
        />
        <select
          name="status"
          defaultValue={filters.status ?? ''}
          className="h-9 rounded-md border border-border bg-card px-2 text-xs text-foreground"
        >
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <button className="h-9 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted">Search</button>
      </form>
      <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Post</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Views</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data ?? []).map((post) => (
              <tr key={post.id} className="hover:bg-muted/50">
                <td className="max-w-[420px] px-4 py-3.5">
                  <Link href={`/admin/blog/${post.id}/`} className="block truncate font-medium hover:underline">{post.title}</Link>
                  <div className="mt-1 truncate text-[10px] text-muted-foreground">{post.excerpt || `/${post.slug}`}</div>
                </td>
                <td className="px-4 py-3.5">
                  <span className={`rounded-full px-2 py-1 text-[10px] font-medium ${post.status === 'published' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>
                    {post.status}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-muted-foreground">{post.views}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">{formatDate(post.publish_date ?? post.updated_at)}</td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Link href={`/admin/blog/${post.id}/`} className="font-medium underline underline-offset-2">Edit</Link>
                    <ConfirmSubmit
                      action={deleteBlogPostAction}
                      fields={{ id: post.id }}
                      confirmation="Delete this blog post permanently?"
                      label="Delete"
                      className="text-destructive underline underline-offset-2"
                    />
                  </div>
                </td>
              </tr>
            ))}
            {!data?.length ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">No blog posts found.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
