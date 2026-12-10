// Supabase reports a failed magic-link redirect as ?error=…&error_code=… plus the same params in
// the URL hash. The hash router would read that hash as a route and show its 404, so the error is
// read and stripped before the router (or the Supabase client) sees the URL.

const KEYS = ['error', 'error_code', 'error_description'] as const

export interface AuthRedirectError {
  code: string
  message: string
}

function hashParams(url: URL): URLSearchParams | null {
  const h = url.hash.replace(/^#\/?/, '')
  return h.includes('=') ? new URLSearchParams(h) : null
}

/** Reads a Supabase auth error from the search or hash, or null when there is none. */
export function parseAuthRedirectError(href: string): AuthRedirectError | null {
  const url = new URL(href)
  const hash = hashParams(url)
  const get = (k: string) => url.searchParams.get(k) ?? hash?.get(k) ?? null
  if (!KEYS.some((k) => get(k))) return null
  const code = get('error_code') ?? get('error') ?? 'unknown'
  const message =
    code === 'otp_expired'
      ? 'That sign-in link has expired or was already used. Send yourself a new one.'
      : (get('error_description') ?? 'Sign-in failed. Send yourself a new link.')
  return { code, message }
}

/** The same URL without the error params; an error hash becomes the home route. */
export function stripAuthRedirectError(href: string): string {
  const url = new URL(href)
  for (const k of KEYS) url.searchParams.delete(k)
  if (hashParams(url)?.has('error') || hashParams(url)?.has('error_code')) url.hash = '#/'
  return url.toString()
}

let captured: AuthRedirectError | null = null

/** Call once at startup, before the router is created. */
export function captureAuthRedirectError(): void {
  const href = window.location.href
  const err = parseAuthRedirectError(href)
  if (!err) return
  captured = err
  window.history.replaceState(window.history.state, '', stripAuthRedirectError(href))
}

/** The error captured at startup, if any. */
export function getAuthRedirectError(): AuthRedirectError | null {
  return captured
}

export function clearAuthRedirectError(): void {
  captured = null
}
