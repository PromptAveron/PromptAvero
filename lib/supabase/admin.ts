import 'server-only'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export async function requireAdmin() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/admin/login/')
  const { data: profile } = await supabase
    .from('admin_profiles')
    .select('display_name,role')
    .eq('user_id', user.id)
    .maybeSingle()
  if (user.app_metadata?.role !== 'admin' && !profile) {
    await supabase.auth.signOut()
    redirect('/admin/login/?error=unauthorized')
  }
  return { supabase, user, profile }
}

export async function authorizeAdminAction() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) {
    throw new Error('You are not authorized to perform this action.')
  }
  const { data: profile } = await supabase
    .from('admin_profiles')
    .select('display_name,role')
    .eq('user_id', user.id)
    .maybeSingle()
  if (user.app_metadata?.role !== 'admin' && !profile) {
    throw new Error('You are not authorized to perform this action.')
  }
  return { supabase, user, profile }
}
