import { createSupabaseServerClient } from '@/lib/supabase/server'
import { deleteImageKitFile, getImageKitConfig, uploadImageKitFile } from '@/lib/imagekit-server'

const promptImageTypes = ['image/jpeg', 'image/png', 'image/webp']
const brandImageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']

async function getAdminUser() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return null
  const { data: profile } = await supabase.from('admin_profiles').select('user_id').eq('user_id', user.id).maybeSingle()
  if (user.app_metadata?.role !== 'admin' && !profile) return null
  return { supabase, user }
}

export async function POST(request: Request) {
  const admin = await getAdminUser()
  if (!admin) return Response.json({ error: 'You are not authorized to upload images.' }, { status: 401 })
  let imageKitConfig
  try {
    imageKitConfig = await getImageKitConfig()
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'ImageKit is not configured.' },
      { status: 503 },
    )
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 5 * 1024 * 1024 + 128 * 1024) {
    return Response.json({ error: 'The upload exceeds the allowed file size.' }, { status: 413 })
  }

  const formData = await request.formData()
  const file = formData.get('file')
  const purpose = formData.get('purpose')
  if (!(file instanceof File) || !['prompt', 'branding', 'blog', 'collection', 'review', 'media'].includes(String(purpose))) {
    return Response.json({ error: 'Invalid image upload request.' }, { status: 400 })
  }

  const isPromptImage = purpose === 'prompt'
  const isMediaAsset = purpose === 'media'
  const isContentImage = ['prompt', 'blog', 'collection', 'review', 'media'].includes(String(purpose))
  const asset = formData.get('asset')
  const promptId = formData.get('promptId')
  if (isPromptImage && (typeof promptId !== 'string' || !/^[0-9a-f-]{36}$/i.test(promptId))) {
    return Response.json({ error: 'Invalid prompt image upload request.' }, { status: 400 })
  }
  if (purpose === 'branding' && asset !== 'logo' && asset !== 'favicon') {
    return Response.json({ error: 'Invalid brand asset upload request.' }, { status: 400 })
  }

  const acceptedTypes = isMediaAsset
    ? [...promptImageTypes, 'image/x-icon', 'image/vnd.microsoft.icon']
    : isContentImage ? promptImageTypes : asset === 'logo'
    ? ['image/png', 'image/jpeg', 'image/webp']
    : brandImageTypes.filter((type) => type !== 'image/jpeg')
  const maxSize = isMediaAsset ? 5 * 1024 * 1024 : isContentImage ? 4 * 1024 * 1024 : 2 * 1024 * 1024
  if (!acceptedTypes.includes(file.type)) {
    return Response.json({ error: 'This image format is not supported.' }, { status: 400 })
  }
  if (file.size === 0 || file.size > maxSize) {
    return Response.json({ error: `File must be smaller than ${maxSize / (1024 * 1024)} MB.` }, { status: 413 })
  }

  if (isPromptImage) {
    const { data: prompt, error: promptError } = await admin.supabase.from('prompts').select('id').eq('id', promptId).maybeSingle()
    if (promptError) return Response.json({ error: `Could not verify the prompt: ${promptError.message}` }, { status: 500 })
    if (!prompt) return Response.json({ error: 'The selected prompt does not exist.' }, { status: 404 })
    const { count, error: countError } = await admin.supabase
      .from('prompt_images')
      .select('id', { count: 'exact', head: true })
      .eq('prompt_id', promptId)
    if (countError) return Response.json({ error: `Could not verify prompt image capacity: ${countError.message}` }, { status: 500 })
    if ((count ?? 0) >= 5) return Response.json({ error: 'This prompt already has five images.' }, { status: 409 })
  }

  const extension = file.type === 'image/jpeg' ? 'jpg'
    : file.type === 'image/x-icon' || file.type === 'image/vnd.microsoft.icon' ? 'ico'
      : file.type.split('/')[1]
  const fileName = `${String(purpose)}-${crypto.randomUUID()}.${extension}`
  const folder = isPromptImage
    ? `/prompts/${promptId}`
    : purpose === 'branding'
      ? `/branding/${admin.user.id}/${asset}`
      : purpose === 'blog'
        ? '/blog'
        : isMediaAsset
          ? '/media'
      : `/${String(purpose)}s`
  try {
    const uploaded = await uploadImageKitFile(file, fileName, folder, imageKitConfig)
    if (isMediaAsset) {
      const defaultTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 200) || 'Image'
      const title = String(formData.get('title') ?? '').trim().slice(0, 200) || defaultTitle
      const altText = String(formData.get('alt_text') ?? '').trim().slice(0, 500) || defaultTitle
      const { error: insertError } = await admin.supabase.from('media_assets').insert({
        imagekit_file_id: uploaded.fileId,
        url: uploaded.url,
        title,
        alt_text: altText,
        filename: file.name.slice(0, 255),
        size: file.size,
        mime_type: file.type,
      })
      if (insertError) {
        try {
          await deleteImageKitFile(uploaded.fileId, imageKitConfig)
        } catch (cleanupError) {
          return Response.json(
            { error: `Could not save media details: ${insertError.message}. ImageKit cleanup also failed: ${cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error.'}` },
            { status: 502 },
          )
        }
        return Response.json({ error: `Could not save media details: ${insertError.message}` }, { status: 500 })
      }
    }
    return Response.json(uploaded)
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'ImageKit upload failed.' },
      { status: 502 },
    )
  }
}

export async function DELETE(request: Request) {
  const admin = await getAdminUser()
  if (!admin) return Response.json({ error: 'You are not authorized to delete images.' }, { status: 401 })

  const body: unknown = await request.json()
  if (!body || typeof body !== 'object' || !('fileId' in body) || typeof body.fileId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(body.fileId)) {
    return Response.json({ error: 'Invalid ImageKit file ID.' }, { status: 400 })
  }
  try {
    await deleteImageKitFile(body.fileId, await getImageKitConfig())
    return Response.json({ success: true })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'ImageKit cleanup failed.' },
      { status: 502 },
    )
  }
}
