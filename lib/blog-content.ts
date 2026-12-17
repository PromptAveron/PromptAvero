import { createSupabasePublicClient, hasSupabaseConfig } from '@/lib/supabase/server'

export type PublicBlogPost = {
  id: string
  title: string
  slug: string
  status: string
  category_id: string | null
  publish_date: string | null
  reading_time_override: number | null
  excerpt: string | null
  content: unknown
  featured_image_url: string | null
  featured_image_alt: string | null
  tags: string[]
  meta_description: string | null
  seo_title: string | null
  views: number
  created_at: string
  updated_at: string
  category_name: string
}

const postFields = 'id,title,slug,status,category_id,publish_date,reading_time_override,excerpt,content,featured_image_url,featured_image_alt,tags,meta_description,seo_title,views,created_at,updated_at'

export function blogContentText(content: unknown): string {
  if (typeof content === 'string') {
    if (!/<(?:p|h[1-6]|br|li|blockquote|ul|ol)\b/i.test(content)) return content
    return content
      .replace(/<h2\b[^>]*>/gi, '\n\n## ')
      .replace(/<\/h2>/gi, '\n\n')
      .replace(/<h[34]\b[^>]*>/gi, '\n\n### ')
      .replace(/<\/h[34]>/gi, '\n\n')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<\/li>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|blockquote|ul|ol|div)>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  if (content && typeof content === 'object' && 'text' in content && typeof content.text === 'string') return content.text
  if (content && typeof content === 'object' && 'content' in content && typeof content.content === 'string') return content.content
  return ''
}

function readingTime(post: Pick<PublicBlogPost, 'reading_time_override' | 'content'>) {
  if (post.reading_time_override && post.reading_time_override > 0) return post.reading_time_override
  const words = blogContentText(post.content).trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 220))
}

async function categoryNames(ids: string[]) {
  if (!ids.length || !hasSupabaseConfig()) return new Map<string, string>()
  const supabase = createSupabasePublicClient()
  const { data, error } = await supabase.from('categories').select('id,name').in('id', ids)
  if (error) throw new Error(`Could not load blog categories: ${error.message}`)
  return new Map((data ?? []).map((category) => [category.id, category.name]))
}

function mapPost(row: Omit<PublicBlogPost, 'category_name'>, names: Map<string, string>): PublicBlogPost {
  return { ...row, category_name: row.category_id ? names.get(row.category_id) ?? 'Guides' : 'Guides' }
}

export function getBlogReadingTime(post: Pick<PublicBlogPost, 'reading_time_override' | 'content'>) {
  return readingTime(post)
}

export async function getPublicBlogPosts({
  search = '',
  category = '',
  page = 1,
  pageSize = 12,
}: {
  search?: string
  category?: string
  page?: number
  pageSize?: number
} = {}) {
  if (!hasSupabaseConfig()) return { posts: [] as PublicBlogPost[], count: 0 }
  const supabase = createSupabasePublicClient()
  const now = new Date().toISOString()
  let query = supabase
    .from('blog_posts')
    .select(postFields, { count: 'exact' })
    .eq('status', 'published')
    .or(`publish_date.is.null,publish_date.lte.${now}`)

  const term = search.trim().replace(/[,%()_*]/g, ' ').replace(/\s+/g, ' ').slice(0, 100)
  if (term) query = query.or(`title.ilike.%${term}%,slug.ilike.%${term}%,excerpt.ilike.%${term}%`)
  if (category) query = query.eq('category_id', category)

  const safePage = Math.max(1, page)
  const { data, count, error } = await query
    .order('publish_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .range((safePage - 1) * pageSize, safePage * pageSize - 1)
  if (error) throw new Error(`Could not load blog posts: ${error.message}`)
  const rows = (data ?? []) as unknown as Omit<PublicBlogPost, 'category_name'>[]
  const names = await categoryNames([...new Set(rows.flatMap((row) => row.category_id ? [row.category_id] : []))])
  return { posts: rows.map((row) => mapPost(row, names)), count: count ?? 0 }
}

export async function getPublicBlogPost(slug: string) {
  if (!hasSupabaseConfig()) return null
  const supabase = createSupabasePublicClient()
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('blog_posts')
    .select(postFields)
    .eq('slug', slug)
    .eq('status', 'published')
    .or(`publish_date.is.null,publish_date.lte.${now}`)
    .maybeSingle()
  if (error) throw new Error(`Could not load blog post: ${error.message}`)
  if (!data) return null
  const row = data as unknown as Omit<PublicBlogPost, 'category_name'>
  const names = await categoryNames(row.category_id ? [row.category_id] : [])
  return mapPost(row, names)
}

export async function getRelatedBlogPosts(post: PublicBlogPost, limit = 3) {
  if (!hasSupabaseConfig()) return []
  const supabase = createSupabasePublicClient()
  let query = supabase
    .from('blog_posts')
    .select(postFields)
    .eq('status', 'published')
    .neq('id', post.id)
    .or(`publish_date.is.null,publish_date.lte.${new Date().toISOString()}`)
  if (post.category_id) query = query.eq('category_id', post.category_id)
  const { data, error } = await query.order('publish_date', { ascending: false, nullsFirst: false }).limit(limit)
  if (error) throw new Error(`Could not load related blog posts: ${error.message}`)
  const rows = (data ?? []) as unknown as Omit<PublicBlogPost, 'category_name'>[]
  const names = await categoryNames([...new Set(rows.flatMap((row) => row.category_id ? [row.category_id] : []))])
  return rows.map((row) => mapPost(row, names))
}

export async function getPublicBlogCategories() {
  if (!hasSupabaseConfig()) return []
  const supabase = createSupabasePublicClient()
  const { data, error } = await supabase
    .from('categories')
    .select('id,name')
    .eq('type', 'blog')
    .eq('is_published', true)
    .order('sort_order')
  if (error) throw new Error(`Could not load blog categories: ${error.message}`)
  return data ?? []
}
