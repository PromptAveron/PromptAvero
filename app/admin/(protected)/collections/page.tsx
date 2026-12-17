import Link from 'next/link'
import { ConfirmSubmit } from '@/components/admin/confirm-submit'
import { deleteCollectionAction, saveCollectionAction } from '@/app/admin/actions'
import { requireAdmin } from '@/lib/supabase/admin'

export default async function CollectionsPage({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  const [filters, { supabase }] = await Promise.all([searchParams, requireAdmin()])
  const [collectionsResult, promptsResult] = await Promise.all([
    supabase.from('collections').select('*').order('updated_at', { ascending: false }),
    supabase.from('prompts').select('id,title,slug').neq('status', 'trashed').order('title'),
  ])
  if (collectionsResult.error) throw new Error(`Could not load collections: ${collectionsResult.error.message}`)
  const collections = collectionsResult.data ?? []
  return (
    <div>
      {filters.saved ? <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">Collection saved.</p> : null}
      {filters.deleted ? <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">Collection deleted.</p> : null}
      <header className="flex items-end justify-between"><div><h1 className="text-3xl font-semibold">Collections</h1><p className="mt-2 text-sm text-slate-500">{collections.length} collections</p></div></header>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Collection</th><th className="px-4 py-3">Prompts</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">
            {collections.map((collection) => <tr key={collection.id}><td className="px-4 py-4"><div className="font-medium">{collection.title}</div><div className="mt-1 text-xs text-slate-500">/{collection.slug}</div></td><td className="px-4 py-4">{collection.prompt_ids.length}</td><td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-xs ${collection.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{collection.featured ? 'Featured · ' : ''}{collection.status}</span></td><td className="px-4 py-4"><div className="flex gap-3"><button form={`collection-${collection.id}`} className="text-xs font-medium text-blue-700">Edit</button><ConfirmSubmit action={deleteCollectionAction} fields={{ id: collection.id }} confirmation="Delete this collection permanently?" label="Delete" className="text-xs text-red-700" /></div></td></tr>)}
            {!collections.length ? <tr><td colSpan={4} className="px-4 py-14 text-center text-slate-500">No collections yet.</td></tr> : null}
          </tbody></table>
        </div>
        <form action={saveCollectionAction} className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">New collection</h2>
          <div className="mt-4 space-y-4">
            <label className="block text-sm font-medium">Title *<input name="title" required className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
            <label className="block text-sm font-medium">Slug *<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
            <label className="block text-sm font-medium">Description<textarea name="description" rows={3} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
            <label className="block text-sm font-medium">Cover image URL<input name="cover_image_url" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
            <label className="block text-sm font-medium">Cover alt text<input name="cover_alt" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
            <label className="block text-sm font-medium">Prompts<select name="prompt_ids" multiple className="mt-2 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2">{promptsResult.data?.map((prompt) => <option key={prompt.id} value={prompt.id}>{prompt.title}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Status<select name="status" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="draft">Draft</option><option value="published">Published</option></select></label><label className="flex items-center gap-2 pt-7 text-sm font-medium"><input type="checkbox" name="featured" />Featured</label></div>
            <label className="block text-sm font-medium">SEO title<input name="seo_title" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
            <label className="block text-sm font-medium">Meta description<textarea name="meta_description" rows={2} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
            <button className="w-full rounded-md bg-blue-600 py-2.5 text-xs font-semibold text-white">Create collection</button>
          </div>
        </form>
      </div>
    </div>
  )
}
