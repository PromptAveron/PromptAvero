import { notFound } from 'next/navigation'
import { saveBlogPostAction } from '@/app/admin/actions'
import { BlogContentEditor } from '@/components/admin/blog-content-editor'
import { blogContentText } from '@/lib/blog-content'
import { requireAdmin } from '@/lib/supabase/admin'

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase } = await requireAdmin()
  const [postResult, categoryResult] = await Promise.all([
    supabase.from('blog_posts').select('*').eq('id', id).single(),
    supabase.from('categories').select('id,name').eq('type', 'blog').order('sort_order'),
  ])
  if (postResult.error?.code === 'PGRST116') notFound()
  if (postResult.error) throw new Error(`Could not load blog post: ${postResult.error.message}`)
  const post = postResult.data
  const content = blogContentText(post.content)
  return (
    <form action={saveBlogPostAction} className="mx-auto max-w-5xl">
      <input type="hidden" name="id" value={post.id} />
      <header className="mb-6 flex items-center justify-between"><h1 className="text-3xl font-semibold">Edit post</h1><button className="rounded-md bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white">Update post</button></header>
      <section className="rounded-xl border border-slate-200 bg-white p-6"><div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-medium sm:col-span-2">Title *<input name="title" required defaultValue={post.title} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium">Slug *<input name="slug" required defaultValue={post.slug} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium">Status<select name="status" defaultValue={post.status} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="draft">Draft</option><option value="published">Published</option></select></label>
        <label className="text-sm font-medium">Category<select name="category_id" defaultValue={post.category_id ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3"><option value="">None</option>{categoryResult.data?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="text-sm font-medium">Publish date<input name="publish_date" type="datetime-local" defaultValue={post.publish_date ? new Date(post.publish_date).toISOString().slice(0,16) : ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium">Reading time<input name="reading_time_override" type="number" min="1" defaultValue={post.reading_time_override ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium sm:col-span-2">Excerpt<textarea name="excerpt" maxLength={500} rows={3} defaultValue={post.excerpt ?? ''} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <div className="text-sm font-medium sm:col-span-2">Article content *<div className="mt-2"><BlogContentEditor defaultValue={content} /></div></div>
        <label className="text-sm font-medium">Featured image URL<input name="featured_image_url" defaultValue={post.featured_image_url ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium">Featured image alt text<input name="featured_image_alt" defaultValue={post.featured_image_alt ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium">Tags<input name="tags" defaultValue={post.tags.join(', ')} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium">SEO title<input name="seo_title" defaultValue={post.seo_title ?? ''} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3" /></label>
        <label className="text-sm font-medium sm:col-span-2">Meta description<textarea name="meta_description" rows={3} defaultValue={post.meta_description ?? ''} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
      </div></section>
    </form>
  )
}
