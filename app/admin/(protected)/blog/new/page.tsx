import { saveBlogPostAction } from '@/app/admin/actions'
import { BlogPostForm } from '@/components/admin/blog-post-form'
import { requireAdmin } from '@/lib/supabase/admin'

export default async function NewBlogPostPage() {
  const { supabase, user, profile } = await requireAdmin()
  const { data: categories, error } = await supabase
    .from('categories')
    .select('id,name')
    .eq('type', 'blog')
    .order('sort_order')

  if (error) throw new Error(`Could not load blog categories: ${error.message}`)

  return (
    <BlogPostForm
      action={saveBlogPostAction}
      categories={categories ?? []}
      author={profile?.display_name || user.email || 'Administrator'}
    />
  )
}
