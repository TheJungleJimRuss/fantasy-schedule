const FALLBACK_ZONES = [
  'UTC',
  'America/Anchorage', 'America/Chicago', 'America/Denver', 'America/Halifax', 'America/Los_Angeles',
  'America/Mexico_City', 'America/New_York', 'America/Sao_Paulo', 'America/Toronto', 'America/Vancouver',
  'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi',
  'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Kolkata', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Perth', 'Australia/Sydney',
  'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Dublin', 'Europe/London', 'Europe/Madrid', 'Europe/Moscow', 'Europe/Paris',
  'Pacific/Auckland', 'Pacific/Honolulu',
]

/** IANA zone names for the picker, always including `current` so a saved value stays selectable. */
export function timeZoneOptions(current?: string | null): string[] {
  let zones: string[] = FALLBACK_ZONES
  try {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone')
    if (supported?.length) zones = supported.includes('UTC') ? supported : ['UTC', ...supported]
  } catch {
    // Older browsers: keep the fallback list.
  }
  return current && !zones.includes(current) ? [current, ...zones] : zones
}
