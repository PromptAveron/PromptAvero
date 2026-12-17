'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus } from 'lucide-react'
import { saveBrandAssetAction } from '@/app/admin/actions'
import { MediaLibraryPicker, type MediaAsset } from '@/components/admin/media-library'

export function BrandAssetUpload({
  asset,
  currentUrl,
}: {
  asset: 'logo' | 'favicon'
  currentUrl?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const label = asset === 'logo' ? 'Site logo' : 'Favicon'

  async function selectAsset(selectedAssets: MediaAsset[]) {
    const selected = selectedAssets[0]
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      const acceptedTypes = asset === 'logo'
        ? ['image/png', 'image/jpeg', 'image/webp']
        : ['image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']
      if (!selected.mime_type || !acceptedTypes.includes(selected.mime_type)) {
        throw new Error(asset === 'logo'
          ? 'Choose a PNG, JPEG, or WebP logo.'
          : 'Choose a PNG, WebP, or ICO favicon.')
      }
      if (selected.size !== null && selected.size > 2 * 1024 * 1024) throw new Error('File must be 2 MB or smaller.')
      await saveBrandAssetAction(asset, selected.url)
      router.refresh()
    } catch (selectionError) {
      setError(selectionError instanceof Error ? selectionError.message : 'Could not use the selected image.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
          {currentUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={currentUrl} alt={`${label} preview`} className="max-h-full max-w-full object-contain" />
          ) : <ImagePlus size={18} className="text-muted-foreground" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">{label}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {asset === 'logo' ? 'PNG, JPEG, or WebP · up to 2 MB' : 'PNG, WebP, or ICO · up to 2 MB'}
          </p>
          <MediaLibraryPicker
            onSelect={selectAsset}
            accept={asset === 'logo' ? 'image/png,image/jpeg,image/webp' : 'image/png,image/webp,image/x-icon,.ico'}
            allowedTypes={asset === 'logo'
              ? ['image/png', 'image/jpeg', 'image/webp']
              : ['image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']}
            maxFileSizeBytes={2 * 1024 * 1024}
            disabled={busy}
            triggerLabel={`${currentUrl ? 'Replace' : 'Choose'} ${asset} from media library`}
            triggerClassName="mt-2 inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-60"
          >
            {busy ? 'Saving…' : currentUrl ? 'Replace file' : `Choose ${asset}`}
          </MediaLibraryPicker>
        </div>
      </div>
      {error ? <p role="alert" className="mt-3 text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
