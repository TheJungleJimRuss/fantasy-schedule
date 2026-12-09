/** A message to show for a thrown value (an Error, or a Supabase error object with a `message`). */
export function errText(e: unknown, fallback = 'Something went wrong.'): string {
  if (e instanceof Error) return e.message
  const message = (e as { message?: unknown } | null)?.message
  return typeof message === 'string' && message ? message : fallback
}
