// Turn the kinds of address people paste for a calendar into the .ics feed address to fetch.
// Pure, no imports (the sync Edge Function runs it under Deno too).

const GOOGLE_HOSTS = ['calendar.google.com', 'www.google.com']

function decodeCalendarId(value: string): string | null {
  const plain = value.trim()
  if (!plain) return null
  if (plain.includes('@')) return plain
  // Google's "Add calendar" links carry the calendar id as base64 (usually unpadded).
  try {
    const b64 = plain.replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const decoded = atob(padded)
    return /^[\x21-\x7e]+$/.test(decoded) && decoded.length > 2 ? decoded : null
  } catch {
    return null
  }
}

/**
 * The address to fetch for a pasted calendar address.
 * - webcal:// becomes https://;
 * - Google Calendar share, embed and "add calendar" links (`?cid=` or `?src=`) become the calendar's
 *   public .ics feed (works only if that calendar is public; private ones need the secret address);
 * - anything else comes back trimmed, unchanged.
 */
export function normalizeCalendarAddress(raw: string): string {
  const text = raw.trim()
  const asHttps = text.replace(/^webcal:\/\//i, 'https://')
  let url: URL
  try {
    url = new URL(asHttps)
  } catch {
    return asHttps
  }
  if (!GOOGLE_HOSTS.includes(url.hostname) || !url.pathname.startsWith('/calendar')) return asHttps
  if (url.pathname.startsWith('/calendar/ical/')) return asHttps
  const value = url.searchParams.get('cid') ?? url.searchParams.get('src')
  const id = value ? decodeCalendarId(value) : null
  if (!id) return asHttps
  return `https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`
}
