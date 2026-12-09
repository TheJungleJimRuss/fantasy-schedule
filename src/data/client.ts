import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY (see .env.example).')
}

// Session persistence and magic-link detection use the supabase-js defaults, except the PKCE flow:
// the implicit flow returns tokens in the URL hash, which would collide with hash routing.
export const supabase = createClient(url, anonKey, { auth: { flowType: 'pkce' } })
