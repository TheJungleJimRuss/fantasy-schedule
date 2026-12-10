import { supabase } from './client'
import type { Block, DateAddon } from './types'
import { unwrap } from './util'

type NewDateAddon = Omit<DateAddon, 'id'>
type NewBlock = Omit<Block, 'id'>

// profile_ids: one or many (a group's members). RLS limits what comes back.
export async function listDateAddons(profileIds: string[]): Promise<DateAddon[]> {
  return unwrap(await supabase.from('date_addons').select('*').in('profile_id', profileIds))
}
export async function createDateAddon(a: NewDateAddon): Promise<DateAddon> {
  return unwrap(await supabase.from('date_addons').insert(a).select().single())
}
export async function updateDateAddon(id: string, a: Partial<NewDateAddon>): Promise<DateAddon> {
  return unwrap(await supabase.from('date_addons').update(a).eq('id', id).select().single())
}
export async function deleteDateAddon(id: string): Promise<void> {
  unwrap(await supabase.from('date_addons').delete().eq('id', id))
}

export async function listBlocks(profileIds: string[]): Promise<Block[]> {
  return unwrap(await supabase.from('blocks').select('*').in('profile_id', profileIds)) as Block[]
}
export async function createBlock(b: NewBlock): Promise<Block> {
  return unwrap(await supabase.from('blocks').insert(b).select().single()) as Block
}
export async function updateBlock(id: string, b: Partial<NewBlock>): Promise<Block> {
  return unwrap(await supabase.from('blocks').update(b).eq('id', id).select().single()) as Block
}
export async function deleteBlock(id: string): Promise<void> {
  unwrap(await supabase.from('blocks').delete().eq('id', id))
}
