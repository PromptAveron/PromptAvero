import { createClient } from '@supabase/supabase-js'
import { readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const adminUserId = process.env.SUPABASE_ADMIN_USER_ID
const imageKitPrivateKey = process.env.IMAGEKIT_PRIVATE_KEY
if (!supabaseUrl || !serviceRoleKey || !adminUserId || !imageKitPrivateKey) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ADMIN_USER_ID, and IMAGEKIT_PRIVATE_KEY before importing.')
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const imageKitAuthorization = `Basic ${Buffer.from(`${imageKitPrivateKey}:`).toString('base64')}`
async function uploadImage(contents, fileName, folder, mimeType) {
  const formData = new FormData()
  formData.set('file', new Blob([contents], { type: mimeType }), fileName)
  formData.set('fileName', fileName)
  formData.set('folder', folder)
  const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    headers: { Authorization: imageKitAuthorization },
    body: formData,
  })
  if (!response.ok) throw new Error(`ImageKit upload failed (HTTP ${response.status}).`)
  const result = await response.json()
  if (typeof result.fileId !== 'string' || typeof result.url !== 'string') {
    throw new Error('ImageKit returned an invalid upload response.')
  }
  return result
}

async function deleteImage(fileId) {
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: imageKitAuthorization },
  })
  if (!response.ok) throw new Error(`ImageKit file deletion failed (HTTP ${response.status}).`)
}

const categories = JSON.parse(await readFile(join(root, 'data', 'categories.json'), 'utf8'))
const prompts = JSON.parse(await readFile(join(root, 'data', 'prompts.json'), 'utf8'))
const categoryIds = new Map()

for (const category of categories) {
  const { data: existing, error: lookupError } = await supabase.from('categories').select('id').eq('slug', category.slug).maybeSingle()
  if (lookupError) throw new Error(`Could not check category "${category.slug}": ${lookupError.message}`)
  if (existing) {
    categoryIds.set(category.slug, existing.id)
    continue
  }
  const { data, error } = await supabase.from('categories').insert({
    name: category.name,
    slug: category.slug,
    description: category.description,
    image_url: category.image,
    seo_title: category.seoTitle ?? null,
    meta_description: category.seoDescription ?? null,
    sort_order: category.displayOrder,
    is_published: category.isVisible,
  }).select('id').single()
  if (error) throw new Error(`Could not import category "${category.slug}": ${error.message}`)
  categoryIds.set(category.slug, data.id)
}

for (const prompt of prompts) {
  const { data: existing, error: lookupError } = await supabase.from('prompts').select('id').eq('slug', prompt.slug).maybeSingle()
  if (lookupError) throw new Error(`Could not check prompt "${prompt.slug}": ${lookupError.message}`)
  if (existing) {
    console.info(`Skipped existing prompt: ${prompt.slug}`)
    continue
  }
  const categoryId = categoryIds.get(prompt.categorySlug)
  if (!categoryId) throw new Error(`No imported category exists for prompt "${prompt.slug}".`)
  const { data: inserted, error: promptError } = await supabase.from('prompts').insert({
    title: prompt.title,
    slug: prompt.slug,
    excerpt: prompt.shortDescription,
    prompt_text: prompt.promptText,
    category_id: categoryId,
    tags: prompt.tags ?? [],
    art_style: prompt.imageStyle ?? null,
    use_case: prompt.promptType ?? null,
    aspect_ratio: prompt.aspectRatio ?? null,
    model_name: prompt.aiModel ?? null,
    seo_title: prompt.seoTitle ?? null,
    meta_description: prompt.seoDescription ?? null,
    status: prompt.status === 'published' ? 'published' : 'draft',
    is_featured: Boolean(prompt.isFeatured),
    published_at: prompt.publishedAt ? new Date(prompt.publishedAt).toISOString() : null,
    created_by: adminUserId,
  }).select('id').single()
  if (promptError) throw new Error(`Could not import prompt "${prompt.slug}": ${promptError.message}`)

  const uploadedFileIds = []
  try {
    for (const [index, image] of prompt.images.entries()) {
      const localPath = join(root, 'public', image.src.replace(/^\/+/, ''))
      const contents = await readFile(localPath)
      const info = await stat(localPath)
      const extension = image.src.toLowerCase().split('.').pop()
      const mimeType = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : null
      if (!mimeType) throw new Error(`Unsupported image format: ${image.src}`)
      if (info.size > 5 * 1024 * 1024) throw new Error(`Image exceeds the 5 MB limit: ${image.src}`)
      const fileName = `${crypto.randomUUID()}-${basename(image.src)}`
      const uploaded = await uploadImage(contents, fileName, `/prompts/${inserted.id}`, mimeType)
      uploadedFileIds.push(uploaded.fileId)
      const { error: imageError } = await supabase.from('prompt_images').insert({
        prompt_id: inserted.id,
        image_url: uploaded.url,
        imagekit_file_id: uploaded.fileId,
        alt_text: image.alt,
        sort_order: image.order ?? index,
        is_primary: Boolean(image.isPrimary),
        mime_type: mimeType,
        file_size: info.size,
        width: image.width,
        height: image.height,
      })
      if (imageError) throw new Error(`Could not attach "${image.src}": ${imageError.message}`)
    }
  } catch (error) {
    for (const fileId of uploadedFileIds) {
      try {
        await deleteImage(fileId)
      } catch (cleanupError) {
        console.error(`ImageKit cleanup also failed for ${prompt.slug}: ${cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error.'}`)
      }
    }
    const { error: deleteError } = await supabase.from('prompts').delete().eq('id', inserted.id)
    if (deleteError) console.error(`Prompt cleanup also failed for ${prompt.slug}: ${deleteError.message}`)
    throw error
  }
  console.info(`Imported prompt and ${prompt.images.length} image(s): ${prompt.slug}`)
}

const demoTextPrompts = [
  ['Product Description Writer', 'product-description-writer', 'Write a polished, benefit-led product description for {{product}}.'],
  ['Social Media Caption Generator', 'social-media-caption-generator', 'Create five engaging social media captions for {{topic}}.'],
  ['SEO Article Outline', 'seo-article-outline', 'Build an SEO-focused article outline for {{keyword}}.'],
  ['Email Campaign Builder', 'email-campaign-builder', 'Write a concise promotional email campaign for {{offer}}.'],
  ['YouTube Script Hook', 'youtube-script-hook', 'Create three strong YouTube opening hooks for {{video_topic}}.'],
  ['Brand Voice Editor', 'brand-voice-editor', 'Rewrite this copy in a clear, warm, premium brand voice: {{copy}}'],
]
for (const [title, slug, body] of demoTextPrompts) {
  const { error } = await supabase.from('text_prompts').upsert({
    title, slug, body, status: 'published', tags: ['demo', 'writing'],
    seo_title: title, meta_description: `A ready-to-use ${title.toLowerCase()} prompt.`,
    created_by: adminUserId, published_at: new Date().toISOString(),
  }, { onConflict: 'slug' })
  if (error) throw new Error(`Could not seed text prompt "${slug}": ${error.message}`)
}

const { data: blogCategory } = await supabase.from('categories').select('id').eq('slug', 'blog-prompt-guides').maybeSingle()
const firstCategoryId = blogCategory?.id ?? categoryIds.values().next().value
const demoPosts = [
  ['How to Write Better AI Image Prompts', 'how-to-write-better-ai-image-prompts', 'A practical guide to structure, style, lighting, camera language, and iteration.'],
  ['Portrait Prompt Ideas for Creators', 'portrait-prompt-ideas-for-creators', 'Explore cinematic, editorial, and lifestyle portrait prompt patterns.'],
  ['AI Photography Editing Workflow', 'ai-photography-editing-workflow', 'A repeatable workflow for improving generated images in a consistent style.'],
]
for (const [title, slug, excerpt] of demoPosts) {
  const { error } = await supabase.from('blog_posts').upsert({
    title, slug, status: 'published', category_id: firstCategoryId,
    author_id: adminUserId, publish_date: new Date().toISOString(),
    reading_time_override: 5, excerpt,
    content: `## Introduction\n\n${excerpt}\n\n## Practical tips\n\nStart with a clear subject, then add style, light, composition, and camera details.\n\n## Frequently asked questions\n\nQ: How do I adapt this guide?\nA: Change one variable at a time and keep the details that already work.`,
    tags: ['ai', 'guides'], seo_title: title,
    meta_description: excerpt,
  }, { onConflict: 'slug' })
  if (error) throw new Error(`Could not seed blog post "${slug}": ${error.message}`)
}

const { data: firstPrompt } = await supabase.from('prompts').select('id').eq('status', 'published').limit(1).maybeSingle()
if (firstPrompt) {
  const { error: collectionError } = await supabase.from('collections').upsert({
    title: 'Best Couple Prompts',
    slug: 'best-couple-prompts',
    description: 'A curated collection of versatile couple portrait prompts.',
    status: 'published',
    featured: true,
    prompt_ids: [firstPrompt.id],
  }, { onConflict: 'slug' })
  if (collectionError) throw new Error(`Could not seed collection: ${collectionError.message}`)
}

if (firstPrompt) {
  const demoReviews = [
    ['Avery Stone', 5, 'Excellent prompt. The output was polished and easy to customize.', 'approved', 'copy_gate'],
    ['Maya Lewis', 4, 'Great structure and a very useful starting point.', 'approved', 'page'],
    ['Jordan Kim', 3, 'I like the prompt but need to adjust the lighting.', 'pending', 'page'],
    ['Samira Noor', 5, 'Saved this prompt for my next campaign.', 'pending', 'copy_gate'],
    ['Leo Martin', 2, 'The result was not close enough to the requested style.', 'rejected', 'page'],
  ]
  for (const [displayName, rating, comment, status, source] of demoReviews) {
    const { error } = await supabase.from('reviews').insert({
      prompt_id: firstPrompt.id,
      display_name: displayName,
      rating,
      comment,
      status,
      source,
    })
    if (error) throw new Error(`Could not seed review for ${displayName}: ${error.message}`)
  }
}

const { error: profileError } = await supabase.from('admin_profiles').upsert({
  user_id: adminUserId,
  email: process.env.SUPABASE_ADMIN_EMAIL ?? 'admin@example.com',
  display_name: 'Administrator',
  role: 'admin',
}, { onConflict: 'user_id' })
if (profileError) throw new Error(`Could not seed admin profile: ${profileError.message}`)

console.info('Seeded text prompts, blog posts, collection, reviews, and admin profile.')
