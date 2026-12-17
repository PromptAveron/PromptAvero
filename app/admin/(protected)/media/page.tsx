import { MediaLibrary } from '@/components/admin/media-library'
import { requireAdmin } from '@/lib/supabase/admin'

export default async function AdminMediaPage() {
  await requireAdmin()
  return <MediaLibrary />
}
