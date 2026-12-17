import Link from 'next/link'
import { deleteTextPromptAction } from '@/app/admin/actions'
import { ConfirmSubmit } from '@/components/admin/confirm-submit'
import { requireAdmin } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/format'

export default async function TextPromptsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; saved?: string; deleted?: string }>
}) {
  const filters = await searchParams
  const page = Math.max(1, Number.parseInt(filters.page ?? '1', 10) || 1)
  const pageSize = 30
  const { supabase } = await requireAdmin()
  let query = supabase.from('text_prompts').select('id,title,slug,status,updated_at,views', { count: 'exact' })
  if (filters.q?.trim()) query = query.or(`title.ilike.%${filters.q.trim()}%,slug.ilike.%${filters.q.trim()}%`)
  if (filters.status === 'draft' || filters.status === 'published') query = query.eq('status', filters.status)
  const { data, count, error } = await query.order('updated_at', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1)
  if (error) throw new Error(`Could not load text prompts: ${error.message}`)
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize))
  return (
    <div>
      {filters.saved ? <p role="status" className="mb-4 rounded-md bg-brand-soft px-3 py-2 text-xs text-brand-text">Text prompt saved.</p> : null}
      {filters.deleted ? <p role="status" className="mb-4 rounded-md bg-brand-soft px-3 py-2 text-xs text-brand-text">Text prompt deleted.</p> : null}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Content</p><h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Text prompts</h1><p className="mt-2 text-sm text-muted-foreground">{count ?? 0} text prompts</p></div>
        <Link href="/admin/text-prompts/new/" className="rounded-md bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover">+ Add text prompt</Link>
      </header>
      <form className="mt-6 flex flex-wrap gap-2 rounded-lg border border-border bg-card p-3">
        <input name="q" defaultValue={filters.q} aria-label="Search text prompts" placeholder="Search title or slug" className="h-10 min-w-56 rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary" />
        <select name="status" defaultValue={filters.status ?? ''} aria-label="Status filter" className="h-10 rounded-md border border-border bg-card px-3 text-sm"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>
        <button className="h-10 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted">Search</button>
      </form>
      <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Title</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Views</th><th className="px-4 py-3 font-medium">Updated</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead>
          <tbody className="divide-y divide-border">
            {(data ?? []).map((prompt) => (
              <tr key={prompt.id} className="hover:bg-muted/50">
                <td className="px-4 py-3.5"><Link href={`/admin/text-prompts/${prompt.id}/edit/`} className="font-medium underline-offset-2 hover:underline">{prompt.title}</Link><div className="mt-1 text-[10px] text-muted-foreground">/{prompt.slug}</div></td>
                <td className="px-4 py-3.5"><span className="rounded-full bg-muted px-2 py-1 capitalize">{prompt.status}</span></td>
                <td className="px-4 py-3.5">{prompt.views}</td><td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">{formatDate(prompt.updated_at)}</td>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <Link href={`/admin/text-prompts/${prompt.id}/edit/`} className="font-medium underline underline-offset-2">Edit</Link>
                    <ConfirmSubmit
                      action={deleteTextPromptAction}
                      fields={{ id: prompt.id }}
                      confirmation={`Delete "${prompt.title}" permanently?`}
                      label="Delete"
                      className="font-medium text-red-700 underline underline-offset-2"
                    />
                  </div>
                </td>
              </tr>
            ))}
            {!data?.length ? <tr><td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">No text prompts found.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground"><span>Page {page} of {totalPages}</span><div className="flex gap-2">{page > 1 ? <Link href={`/admin/text-prompts/?page=${page - 1}`} className="rounded-md border border-border px-3 py-2 hover:bg-muted">Previous</Link> : null}{page < totalPages ? <Link href={`/admin/text-prompts/?page=${page + 1}`} className="rounded-md border border-border px-3 py-2 hover:bg-muted">Next</Link> : null}</div></div>
    </div>
  )
}
