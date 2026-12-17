import Link from 'next/link'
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
      {filters.saved ? <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">Text prompt saved.</p> : null}
      {filters.deleted ? <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">Text prompt deleted.</p> : null}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Content</p><h1 className="mt-2 text-3xl font-semibold">Text prompts</h1><p className="mt-2 text-sm text-slate-500">{count ?? 0} text prompts</p></div>
        <Link href="/admin/text-prompts/new/" className="rounded-md bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700">+ Add text prompt</Link>
      </header>
      <form className="mt-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <input name="q" defaultValue={filters.q} aria-label="Search text prompts" placeholder="Search title or slug" className="h-10 min-w-56 rounded-md border border-slate-300 px-3 text-sm" />
        <select name="status" defaultValue={filters.status ?? ''} aria-label="Status filter" className="h-10 rounded-md border border-slate-300 px-3 text-sm"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>
        <button className="h-10 rounded-md border border-slate-300 px-4 text-sm font-medium">Search</button>
      </form>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Title</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Views</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {(data ?? []).map((prompt) => (
              <tr key={prompt.id}>
                <td className="px-4 py-4"><Link href={`/admin/text-prompts/${prompt.id}/edit/`} className="font-medium hover:underline">{prompt.title}</Link><div className="mt-1 text-xs text-slate-500">/{prompt.slug}</div></td>
                <td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-xs ${prompt.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{prompt.status}</span></td>
                <td className="px-4 py-4">{prompt.views}</td><td className="px-4 py-4 text-slate-500">{formatDate(prompt.updated_at)}</td>
                <td className="px-4 py-4"><Link href={`/admin/text-prompts/${prompt.id}/edit/`} className="font-medium text-blue-700">Edit</Link></td>
              </tr>
            ))}
            {!data?.length ? <tr><td colSpan={5} className="px-4 py-14 text-center text-slate-500">No text prompts found.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span>Page {page} of {totalPages}</span><div className="flex gap-2">{page > 1 ? <Link href={`/admin/text-prompts/?page=${page - 1}`} className="rounded border px-3 py-2">Previous</Link> : null}{page < totalPages ? <Link href={`/admin/text-prompts/?page=${page + 1}`} className="rounded border px-3 py-2">Next</Link> : null}</div></div>
    </div>
  )
}
