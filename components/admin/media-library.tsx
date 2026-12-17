'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Copy, ImagePlus, Search, X } from 'lucide-react'
import { updateImageMetadataAction, updateMediaAssetMetadataAction } from '@/app/admin/actions'
import { copyText } from '@/lib/clipboard'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { uploadImageToImageKit } from '@/lib/imagekit-upload-client'

export type MediaAsset = {
  id: string
  source: 'media' | 'prompt'
  imagekit_file_id: string | null
  url: string
  title: string
  alt_text: string
  filename: string | null
  size: number | null
  mime_type: string | null
  width: number | null
  height: number | null
  created_at: string
}

const pageAccept = 'image/jpeg,image/png,image/webp,image/x-icon,.ico'
const pageAllowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']
const pageMaxFileSize = 5 * 1024 * 1024
const mediaPageSize = 30

function formatFileSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.round(size / 1024)} KB`
}

async function fetchMediaAssets(): Promise<MediaAsset[]> {
  const supabase = createSupabaseBrowserClient()
  const [mediaResult, promptResult] = await Promise.all([
    supabase.from('media_assets')
      .select('id,imagekit_file_id,url,title,alt_text,filename,size,mime_type,width,height,created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase.from('prompt_images')
      .select('id,imagekit_file_id,image_url,alt_text,caption,mime_type,file_size,width,height,created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
  ])
  if (mediaResult.error) {
    if (mediaResult.error.code === '42703') {
      throw new Error('The media library database schema is outdated. Apply supabase/migrations/202612120003_media_library_metadata.sql, then reload this page.')
    }
    throw new Error(`Could not load media library: ${mediaResult.error.message}`)
  }
  if (promptResult.error) throw new Error(`Could not load existing prompt images: ${promptResult.error.message}`)

  const assets: MediaAsset[] = (mediaResult.data ?? []).map((image) => ({
    id: image.id,
    source: 'media',
    imagekit_file_id: image.imagekit_file_id,
    url: image.url,
    title: image.title,
    alt_text: image.alt_text,
    filename: image.filename,
    size: image.size,
    mime_type: image.mime_type,
    width: image.width,
    height: image.height,
    created_at: image.created_at,
  }))
  const urls = new Set(assets.map((asset) => asset.url))
  for (const image of promptResult.data ?? []) {
    if (urls.has(image.image_url)) continue
    urls.add(image.image_url)
    assets.push({
      id: image.id,
      source: 'prompt',
      imagekit_file_id: image.imagekit_file_id,
      url: image.image_url,
      title: image.caption ?? '',
      alt_text: image.alt_text,
      filename: null,
      size: image.file_size,
      mime_type: image.mime_type,
      width: image.width,
      height: image.height,
      created_at: image.created_at,
    })
  }
  return assets.sort((left, right) => right.created_at.localeCompare(left.created_at))
}

type MediaLibraryContentsProps = {
  pickerMode?: boolean
  multiple?: boolean
  maxSelection?: number
  accept?: string
  allowedTypes?: string[]
  maxFileSizeBytes?: number
  onSelect?: (assets: MediaAsset[]) => void | Promise<void>
  onClose?: () => void
}

function MediaLibraryContents({
  pickerMode = false,
  multiple = false,
  maxSelection = 1,
  accept = pageAccept,
  allowedTypes = pageAllowedTypes,
  maxFileSizeBytes = pageMaxFileSize,
  onSelect,
  onClose,
}: MediaLibraryContentsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [assets, setAssets] = useState<MediaAsset[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [detailAssetKey, setDetailAssetKey] = useState<string | null>(null)
  const [naturalDimensions, setNaturalDimensions] = useState<{ assetKey: string; width: number; height: number } | null>(null)
  const [visibleAssetCount, setVisibleAssetCount] = useState(mediaPageSize)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [savingId, setSavingId] = useState('')
  const [copiedId, setCopiedId] = useState('')
  const [savedId, setSavedId] = useState('')
  const [uploadSucceeded, setUploadSucceeded] = useState(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const uploadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [error, setError] = useState('')

  async function refreshAssets() {
    const nextAssets = await fetchMediaAssets()
    setAssets(nextAssets)
    return nextAssets
  }

  useEffect(() => {
    let active = true
    void fetchMediaAssets().then((nextAssets) => {
      if (active) setAssets(nextAssets)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load the media library.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      if (uploadTimerRef.current) clearTimeout(uploadTimerRef.current)
    }
  }, [])

  const filteredAssets = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return assets.filter((asset) => {
      const haystack = [asset.title, asset.alt_text, asset.filename, asset.url].join(' ').toLowerCase()
      return terms.every((term) => haystack.includes(term))
    })
  }, [assets, query])
  const visibleAssets = filteredAssets.slice(0, visibleAssetCount)
  const detailAsset = assets.find((asset) => `${asset.source}:${asset.id}` === detailAssetKey) ?? null
  const detailDimensions = detailAsset && detailAsset.width !== null && detailAsset.height !== null
    ? { width: detailAsset.width, height: detailAsset.height }
    : naturalDimensions?.assetKey === detailAssetKey ? naturalDimensions : null
  const contentLayoutClass = detailAsset
    ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]'
    : pickerMode ? 'flex min-h-0 flex-1 flex-col' : ''

  function isCompatible(asset: MediaAsset) {
    const typeAllowed = !asset.mime_type || allowedTypes.includes(asset.mime_type)
    const sizeAllowed = asset.size === null || asset.size <= maxFileSizeBytes
    return typeAllowed && sizeAllowed
  }

  async function selectAssets(selectedAssets: MediaAsset[]) {
    if (!onSelect) return
    setSelecting(true)
    setError('')
    try {
      await onSelect(selectedAssets)
      onClose?.()
    } catch (selectionError) {
      setError(selectionError instanceof Error ? selectionError.message : 'Could not use the selected images.')
    } finally {
      setSelecting(false)
    }
  }

  function toggleSelected(asset: MediaAsset) {
    if (!isCompatible(asset) || selecting) return
    if (!multiple) {
      void selectAssets([asset])
      return
    }
    setError('')
    setSelectedIds((current) => {
      if (current.includes(asset.id)) return current.filter((id) => id !== asset.id)
      if (current.length >= maxSelection) {
        setError(`Select no more than ${maxSelection} image${maxSelection === 1 ? '' : 's'}.`)
        return current
      }
      return [...current, asset.id]
    })
  }

  async function uploadFile(file: File | undefined) {
    if (!file) return
    setError('')
    setUploadSucceeded(false)
    if (uploadTimerRef.current) clearTimeout(uploadTimerRef.current)
    if (!allowedTypes.includes(file.type)) {
      setError('This image format is not supported here.')
      return
    }
    if (file.size === 0 || file.size > maxFileSizeBytes) {
      setError(`Choose an image smaller than ${(maxFileSizeBytes / (1024 * 1024)).toFixed(0)} MB.`)
      return
    }

    const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 200) || 'Image'
    setUploading(true)
    try {
      await uploadImageToImageKit(file, { purpose: 'media', title, altText: title })
      await refreshAssets()
      setUploadSucceeded(true)
      uploadTimerRef.current = setTimeout(() => setUploadSucceeded(false), 1000)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload the image.')
    } finally {
      setUploading(false)
    }
  }

  async function saveMetadata(event: FormEvent<HTMLFormElement>, asset: MediaAsset) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setSavingId(asset.id)
    setSavedId('')
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    setError('')
    try {
      if (asset.source === 'prompt') {
        const promptImageData = new FormData()
        promptImageData.set('id', asset.id)
        promptImageData.set('alt_text', String(formData.get('alt_text') ?? ''))
        promptImageData.set('caption', String(formData.get('title') ?? ''))
        await updateImageMetadataAction(promptImageData)
      } else {
        await updateMediaAssetMetadataAction(formData)
      }
      await refreshAssets()
      setSavedId(asset.id)
      saveTimerRef.current = setTimeout(() => {
        setSavedId((current) => current === asset.id ? '' : current)
      }, 1000)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save image details.')
    } finally {
      setSavingId('')
    }
  }

  async function copyUrl(asset: MediaAsset) {
    const success = await copyText(asset.url)
    if (!success) {
      setCopiedId('')
      setError('Could not copy the URL. Select and copy it manually.')
      return
    }
    setError('')
    setCopiedId(asset.id)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => {
      setCopiedId((current) => current === asset.id ? '' : current)
    }, 1000)
  }

  return (
    <div className={pickerMode ? 'flex min-h-0 flex-1 flex-col' : 'mt-6 -mb-6 sm:-mb-8'}>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/60 pb-3">
        <label className="min-w-[220px] flex-1 text-xs font-medium">
          Search images
          <span className="relative mt-1.5 block">
            <Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(event) => { setVisibleAssetCount(mediaPageSize); setQuery(event.target.value) }} placeholder="Title, alt text, filename, or URL" className="h-10 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm font-normal" />
          </span>
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(event) => {
            void uploadFile(event.currentTarget.files?.[0])
            event.currentTarget.value = ''
          }}
        />
        <div className="relative">
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <ImagePlus size={15} aria-hidden="true" />
            {uploading ? 'Uploading…' : 'Upload image'}
          </button>
          {uploadSucceeded ? (
            <span role="status" className="media-copy-water-drop pointer-events-none absolute bottom-full right-0 z-10 mb-2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-[10px] font-medium text-white shadow">
              Media Uploaded
            </span>
          ) : null}
        </div>
      </div>
      {error ? <p role="alert" className="mt-3 text-xs text-destructive">{error}</p> : null}
      {pickerMode && multiple ? (
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>{selectedIds.length} selected · up to {maxSelection}</span>
          <button type="button" onClick={() => setSelectedIds([])} disabled={!selectedIds.length} className="underline underline-offset-2 disabled:opacity-40">Clear selection</button>
        </div>
      ) : null}
      <div className={`mt-4 ${contentLayoutClass} ${pickerMode && detailAsset ? 'min-h-0 flex-1' : ''}`}>
        <div className={pickerMode ? 'flex min-h-0 min-w-0 flex-col' : 'min-w-0'}>
          <div className={pickerMode ? 'no-scrollbar min-h-0 flex-1 overflow-y-auto' : 'min-h-0'}>
            {loading ? <p className="py-10 text-center text-sm text-muted-foreground">Loading media…</p> : null}
            {!loading && visibleAssets.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {visibleAssets.map((asset) => {
                  const assetKey = `${asset.source}:${asset.id}`
                  const active = detailAssetKey === assetKey
                  const selected = selectedIds.includes(asset.id)
                  const compatible = isCompatible(asset)
                  return (
                    <article key={assetKey} className="relative">
                      <button
                        type="button"
                        aria-label={`Show details for ${asset.title || asset.alt_text || 'image'}`}
                        aria-pressed={active}
                        onClick={() => setDetailAssetKey(assetKey)}
                        className={`group relative block aspect-[3/4] w-full overflow-hidden rounded-md border bg-muted/30 p-1 transition-colors ${active || selected ? 'border-primary ring-1 ring-primary/40' : 'border-border/70 hover:border-border'}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={asset.url} alt={asset.alt_text || asset.title} loading="lazy" className="h-full w-full rounded-[4px] object-cover" />
                        <span className="absolute inset-x-1 bottom-1 rounded-b-[4px] bg-slate-950/75 px-2 py-2 text-left text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          {asset.title ? <span className="block truncate text-[11px] font-medium">{asset.title}</span> : null}
                          {asset.alt_text ? <span className="mt-0.5 block truncate text-[10px] text-white/75">{asset.alt_text}</span> : null}
                        </span>
                      </button>
                      {pickerMode && multiple ? (
                        <input
                          type="checkbox"
                          aria-label={`Select ${asset.title || asset.alt_text || 'image'}`}
                          title={selected ? 'Remove from selection' : 'Add to selection'}
                          checked={selected}
                          disabled={!compatible || selecting}
                          onChange={() => toggleSelected(asset)}
                          className="absolute left-2 top-2 size-4 rounded border border-border bg-background shadow"
                        />
                      ) : null}
                    </article>
                  )
                })}
              </div>
            ) : null}
            {!loading && filteredAssets.length > visibleAssetCount ? (
              <div className="flex justify-center py-5">
                <button
                  type="button"
                  onClick={() => setVisibleAssetCount((count) => count + mediaPageSize)}
                  className="rounded-md border border-border px-4 py-2 text-xs font-medium hover:bg-muted"
                >
                  Load more
                </button>
              </div>
            ) : null}
            {!loading && !error && !filteredAssets.length ? (
              <p className="rounded-lg border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
                {query ? 'No images match your search.' : 'No images uploaded yet. Upload one or use an image already attached to a prompt.'}
              </p>
            ) : null}
          </div>
        </div>
        {detailAsset ? (
          <aside className={`self-start rounded-lg border border-border bg-card p-4 ${pickerMode ? '' : 'sticky top-4'}`}>
            <div className="space-y-4">
              <div className="overflow-hidden rounded-md border border-border/70 bg-muted/30 p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={detailAsset.url}
                  alt={detailAsset.alt_text || detailAsset.title}
                  onLoad={(event) => {
                    setNaturalDimensions({
                      assetKey: `${detailAsset.source}:${detailAsset.id}`,
                      width: event.currentTarget.naturalWidth,
                      height: event.currentTarget.naturalHeight,
                    })
                  }}
                  className="max-h-72 w-full rounded-[4px] object-contain"
                />
              </div>
              <p className="truncate text-[10px] text-muted-foreground">
                {detailAsset.filename || detailAsset.mime_type || 'Image'}
                {detailDimensions ? ` · ${detailDimensions.width} × ${detailDimensions.height} px` : ' · Dimensions unavailable'}
                {detailAsset.size ? ` · ${formatFileSize(detailAsset.size)}` : ''}
              </p>
              <form key={`${detailAsset.source}:${detailAsset.id}`} onSubmit={(event) => { void saveMetadata(event, detailAsset) }} className="space-y-3">
                <input type="hidden" name="id" value={detailAsset.id} />
                <label className="block text-xs font-medium">
                  Title
                  <input name="title" defaultValue={detailAsset.title} maxLength={200} className="mt-1.5 h-9 w-full rounded border border-border bg-background px-2 text-xs font-normal" />
                </label>
                <label className="block text-xs font-medium">
                  Alt text
                  <input name="alt_text" defaultValue={detailAsset.alt_text} maxLength={500} className="mt-1.5 h-9 w-full rounded border border-border bg-background px-2 text-xs font-normal" />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {pickerMode ? (
                    <button
                      type="button"
                      onClick={() => toggleSelected(detailAsset)}
                      disabled={!isCompatible(detailAsset) || selecting}
                      className="rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {!isCompatible(detailAsset)
                        ? 'Not compatible'
                        : selecting
                          ? 'Selecting…'
                          : multiple
                            ? selectedIds.includes(detailAsset.id) ? 'Remove from selection' : 'Add to selection'
                            : 'Insert image'}
                    </button>
                  ) : null}
                  <div className="relative">
                    <button type="button" onClick={() => { void copyUrl(detailAsset) }} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                      {copiedId === detailAsset.id ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === detailAsset.id ? 'Copied' : 'Copy URL'}
                    </button>
                    {copiedId === detailAsset.id ? (
                      <span role="status" className="media-copy-water-drop pointer-events-none absolute bottom-full left-0 z-10 mb-2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-[10px] font-medium text-white shadow">
                        URL copied
                      </span>
                    ) : null}
                  </div>
                  <div className="relative">
                    <button type="submit" disabled={savingId === detailAsset.id} className="rounded border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50">
                      {savingId === detailAsset.id ? 'Saving…' : 'Save details'}
                    </button>
                    {savedId === detailAsset.id ? (
                      <span role="status" className="media-copy-water-drop pointer-events-none absolute bottom-full right-0 z-10 mb-2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-[10px] font-medium text-white shadow">
                        Details Saved
                      </span>
                    ) : null}
                  </div>
                </div>
              </form>
            </div>
          </aside>
        ) : null}
      </div>
      {pickerMode && multiple ? (
        <div className="mt-3 flex justify-end border-t border-border pt-3">
          <button
            type="button"
            disabled={!selectedIds.length || selecting}
            onClick={() => {
              const selectedAssets = assets.filter((asset) => selectedIds.includes(asset.id))
              void selectAssets(selectedAssets)
            }}
            className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {selecting ? 'Adding images…' : `Use ${selectedIds.length} image${selectedIds.length === 1 ? '' : 's'}`}
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function MediaLibrary() {
  return (
    <div className="mx-auto max-w-7xl pt-10 md:pt-0">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Assets</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Media library</h1>
        <p className="mt-2 text-sm text-muted-foreground">Upload, search, edit image details, and copy image URLs.</p>
      </header>
      <MediaLibraryContents />
    </div>
  )
}

export function MediaLibraryPicker({
  children,
  onSelect,
  triggerClassName,
  triggerLabel,
  accept,
  allowedTypes,
  maxFileSizeBytes,
  multiple = false,
  maxSelection = 1,
  disabled = false,
}: {
  children: ReactNode
  onSelect: (assets: MediaAsset[]) => void | Promise<void>
  triggerClassName: string
  triggerLabel: string
  accept?: string
  allowedTypes?: string[]
  maxFileSizeBytes?: number
  multiple?: boolean
  maxSelection?: number
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" aria-label={triggerLabel} disabled={disabled} onClick={() => setOpen(true)} className={triggerClassName}>
        {children}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="media-picker-title" className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-border bg-card p-4 shadow-2xl sm:p-6">
            <header className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 id="media-picker-title" className="text-lg font-semibold">Choose from media library</h2>
                <p className="mt-1 text-xs text-muted-foreground">Search existing images or upload a new one.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close media library" className="rounded-md p-2 text-muted-foreground hover:bg-muted">
                <X size={18} />
              </button>
            </header>
            <MediaLibraryContents
              pickerMode
              multiple={multiple}
              maxSelection={maxSelection}
              accept={accept}
              allowedTypes={allowedTypes}
              maxFileSizeBytes={maxFileSizeBytes}
              onSelect={onSelect}
              onClose={() => setOpen(false)}
            />
          </section>
        </div>
      ) : null}
    </>
  )
}
