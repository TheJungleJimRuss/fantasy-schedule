import { supabase } from './client'
import { unwrap } from './util'

/** The signed-in person's Calendar link token, created on first use. */
export async function getOrCreateCalendarLinkToken(): Promise<string> {
  return unwrap(await supabase.rpc('get_or_create_calendar_link'))
}

/** Replace the token; the old address stops working at once. Returns the new token. */
export async function resetCalendarLinkToken(): Promise<string> {
  return unwrap(await supabase.rpc('reset_calendar_link'))
}

/** The public address of a Calendar link, https form. Tokens only, never anything else, go in it. */
export function calendarLinkUrl(token: string): string {
  const base = (import.meta.env.VITE_SUPABASE_URL as string).replace(/\/+$/, '')
  return `${base}/functions/v1/calendar-link/${token}.ics`
}

/** The same address as a webcal:// link, which phones open as "subscribe". */
export function calendarLinkWebcalUrl(token: string): string {
  return calendarLinkUrl(token).replace(/^https?:\/\//i, 'webcal://')
}
