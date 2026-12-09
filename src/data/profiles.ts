import { supabase } from './client'
import type { Profile } from './types'
import { unwrap } from './util'

export async function getProfile(id: string): Promise<Profile | null> {
  return unwrap(await supabase.from('profiles').select('id, display_name').eq('id', id).maybeSingle())
}

export async function updateDisplayName(id: string, displayName: string): Promise<Profile> {
  return unwrap(
    await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('id', id).select('id, display_name').single(),
  )
}

export async function listProfiles(ids: string[]): Promise<Profile[]> {
  return unwrap(await supabase.from('profiles').select('id, display_name').in('id', ids))
}
