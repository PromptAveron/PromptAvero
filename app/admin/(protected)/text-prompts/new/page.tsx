import { saveTextPromptAction } from '@/app/admin/actions'
import { requireAdmin } from '@/lib/supabase/admin'

export default async function NewTextPromptPage() {
  const { supabase } = await requireAdmin()
  const { data: categories } = await supabase.from('categories').select('id,name').order('sort_order')
  return (
    <form action={saveTextPromptAction} className="mx-auto max-w-5xl">
      <input type="hidden" name="id" value="" />
      <header className="mb-6 flex items-center justify-between"><div><p className="text-xs text-slate-500">Text prompts</p><h1 className="mt-1 text-3xl font-semibold">New text prompt</h1></div><button className="rounded-md bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white">Save text prompt</button></header>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">Title *<input name="title" required className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">URL slug *<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">Primary category<select name="primary_category_id" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="">None</option>{categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="text-sm font-medium sm:col-span-2">Additional categories<div className="mt-2 grid gap-2 sm:grid-cols-3">{categories?.map((category) => <label key={category.id} className="flex items-center gap-2 font-normal"><input type="checkbox" name="additional_category_ids" value={category.id} />{category.name}</label>)}</div></label>
          <label className="text-sm font-medium sm:col-span-2">Prompt body *<textarea name="body" required rows={12} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
          <label className="text-sm font-medium">Tags<input name="tags" placeholder="writing, marketing" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">Status<select name="status" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="draft">Draft</option><option value="published">Published</option></select></label>
          <label className="text-sm font-medium">SEO title<input name="seo_title" className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
          <label className="text-sm font-medium">Meta description<textarea name="meta_description" rows={3} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        </div>
      </section>
    </form>
  )
}
