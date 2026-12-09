import type { PostgrestError } from '@supabase/supabase-js'

/** Unwrap a Supabase result, throwing on error. */
export function unwrap<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) throw res.error
  return res.data as T
}
