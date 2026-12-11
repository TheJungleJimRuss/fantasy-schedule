// Guards for fetching a person-supplied calendar address from the server (SSRF protection).
// Pure and runtime-neutral: no Deno globals. The DNS lookup is injected, so Vitest can test it
// (src/engine/safeUrl.test.ts). The function that fetches must call `checkUrlAllowed` for the
// first address and again for every redirect target.

/** Thrown when an address must not be fetched. The message is safe to show the person. */
export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsafeUrlError'
  }
}

/** Looks up a host's addresses of one record type; rejects or returns [] when there are none. */
export type Resolver = (host: string, type: 'A' | 'AAAA') => Promise<string[]>

function parseIpv4(text: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text)
  if (!m) return null
  const parts = m.slice(1).map(Number)
  return parts.every((p) => p <= 255) ? parts : null
}

/** Eight 16-bit groups of an IPv6 literal (embedded IPv4 tail allowed), or null if not IPv6. */
function parseIpv6(text: string): number[] | null {
  let s = text.toLowerCase()
  const zone = s.indexOf('%')
  if (zone >= 0) s = s.slice(0, zone)
  if (!s.includes(':')) return null
  const v4 = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(s)
  if (v4) {
    const b = parseIpv4(v4[1])
    if (!b) return null
    s = s.slice(0, -v4[1].length) + ((b[0] << 8) | b[1]).toString(16) + ':' + ((b[2] << 8) | b[3]).toString(16)
  }
  const halves = s.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const missing = 8 - head.length - tail.length
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail]
  if (groups.length !== 8) return null
  const out = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN))
  return out.some(Number.isNaN) ? null : out
}

function privateIpv4(b: number[]): boolean {
  const [a, c] = b
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 ||
    a === 127 ||
    (a === 100 && c >= 64 && c <= 127) || // 100.64.0.0/10 carrier-grade NAT
    (a === 169 && c === 254) ||
    (a === 172 && c >= 16 && c <= 31) ||
    (a === 192 && c === 168) ||
    a >= 224 // multicast and reserved
  )
}

/** True for loopback, private, link-local, unique-local, mapped and otherwise non-public IP literals. Unparseable text is not an IP, so false. */
export function isPrivateIp(ip: string): boolean {
  const text = ip.replace(/^\[|\]$/g, '')
  const v4 = parseIpv4(text)
  if (v4) return privateIpv4(v4)
  const g = parseIpv6(text)
  if (!g) return false
  if (g.every((x) => x === 0)) return true // ::
  if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return true // ::1
  if ((g[0] & 0xfe00) === 0xfc00) return true // fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80) return true // fe80::/10
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return true // ::ffff:0:0/96 mapped IPv4
  if (g.slice(0, 6).every((x) => x === 0)) return true // ::a.b.c.d compatible form
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    return privateIpv4([g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255]) // NAT64 with embedded IPv4
  }
  return false
}

function isIpLiteral(host: string): boolean {
  return parseIpv4(host) !== null || parseIpv6(host) !== null
}

/** True for localhost and other names that only ever mean this machine or an internal network. */
export function isBlockedHostname(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '')
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')
}

export interface CheckOptions {
  /** Local development only: skip the checks (see ALLOW_PRIVATE_CALENDAR_HOSTS in sync-calendars). */
  allowPrivate?: boolean
}

/** Throws UnsafeUrlError unless `raw` is an http(s) address whose host is public (literal or resolved). */
export async function checkUrlAllowed(raw: string | URL, resolve: Resolver, opts: CheckOptions = {}): Promise<URL> {
  let url: URL
  try {
    url = typeof raw === 'string' ? new URL(raw) : raw
  } catch {
    throw new UnsafeUrlError('That does not look like a calendar address.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new UnsafeUrlError('The address must start with http, https or webcal.')
  if (opts.allowPrivate) return url

  const refused = new UnsafeUrlError('That calendar address points to a private network and cannot be used.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isBlockedHostname(host)) throw refused
  if (isIpLiteral(host)) {
    if (isPrivateIp(host)) throw refused
    return url
  }

  const [v4, v6] = await Promise.all([
    resolve(host, 'A').catch(() => [] as string[]),
    resolve(host, 'AAAA').catch(() => [] as string[]),
  ])
  const addresses = [...v4, ...v6]
  if (addresses.length === 0) throw new UnsafeUrlError('Could not find that calendar address.')
  if (addresses.some(isPrivateIp)) throw refused
  return url
}
