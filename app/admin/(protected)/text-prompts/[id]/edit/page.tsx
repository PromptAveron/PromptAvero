import { notFound } from 'next/navigation'
import { ConfirmSubmit } from '@/components/admin/confirm-submit'
import { deleteTextPromptAction, saveTextPromptAction } from '@/app/admin/actions'
import { requireAdmin } from '@/lib/supabase/admin'

export default async function EditTextPromptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams])
  const { supabase } = await requireAdmin()
  const [promptResult, categoryResult] = await Promise.all([
    supabase.from('text_prompts').select('*').eq('id', id).single(),
    supabase.from('categories').select('id,name').order('sort_order'),
  ])
  if (promptResult.error?.code === 'PGRST116') notFound()
  if (promptResult.error) throw new Error(`Could not load text prompt: ${promptResult.error.message}`)
  const prompt = promptResult.data
  const categories = categoryResult.data ?? []
  return (
    <form action={saveTextPromptAction} className="mx-auto max-w-5xl">
      <input type="hidden" name="id" value={prompt.id} />
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-slate-500">Text prompts</p><h1 className="mt-1 text-3xl font-semibold">Edit text prompt</h1></div><div className="flex gap-2"><ConfirmSubmit action={deleteTextPromptAction} fields={{ id: prompt.id }} confirmation="Delete this text prompt permanently?" label="Delete" className="rounded-md border border-red-300 px-3 py-2 text-xs font-semibold text-red-700" /><button className="rounded-md bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white">Update prompt</button></div></header>
      {saved ? <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">Text prompt saved.</p> : null}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">Title *<input name="title" required defaultValue={prompt.title} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">URL slug *<input name="slug" required defaultValue={prompt.slug} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">Primary category<select name="primary_category_id" defaultValue={prompt.primary_category_id ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="">None</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="text-sm font-medium sm:col-span-2">Additional categories<div className="mt-2 grid gap-2 sm:grid-cols-3">{categories.map((category) => <label key={category.id} className="flex items-center gap-2 font-normal"><input type="checkbox" name="additional_category_ids" value={category.id} defaultChecked={prompt.additional_category_ids.includes(category.id)} />{category.name}</label>)}</div></label>
          <label className="text-sm font-medium sm:col-span-2">Prompt body *<textarea name="body" required rows={12} defaultValue={prompt.body} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
          <label className="text-sm font-medium">Tags<input name="tags" defaultValue={prompt.tags.join(', ')} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">Status<select name="status" defaultValue={prompt.status} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="draft">Draft</option><option value="published">Published</option></select></label>
          <label className="text-sm font-medium">SEO title<input name="seo_title" defaultValue={prompt.seo_title ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">Meta description<textarea name="meta_description" rows={3} defaultValue={prompt.meta_description ?? ''} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        </div>
      </section>
    </form>
  )
}
