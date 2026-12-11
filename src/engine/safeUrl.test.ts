import { describe, expect, it } from 'vitest'
import { checkUrlAllowed, isBlockedHostname, isPrivateIp, UnsafeUrlError, type Resolver } from '../../supabase/functions/_shared/safeUrl.ts'

describe('isPrivateIp', () => {
  it.each([
    '0.0.0.0', '0.1.2.3', '10.0.0.1', '10.255.255.255', '127.0.0.1', '127.8.8.8', '169.254.169.254', '172.16.0.1', '172.31.255.255',
    '192.168.1.1', '100.64.0.1', '100.127.255.255', '224.0.0.1', '255.255.255.255',
    '::', '::1', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'febf::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:8.8.8.8', '[::1]', '64:ff9b::a00:1',
  ])('blocks %s', (ip) => expect(isPrivateIp(ip)).toBe(true))

  it.each([
    '8.8.8.8', '1.1.1.1', '172.15.0.1', '172.32.0.1', '100.63.255.255', '100.128.0.1', '169.253.0.1', '192.167.1.1', '11.0.0.1',
    '2606:4700:4700::1111', '2001:db8::1', 'fe00::1', '64:ff9b::808:808', 'example.com',
  ])('allows %s', (ip) => expect(isPrivateIp(ip)).toBe(false))
})

describe('isBlockedHostname', () => {
  it('blocks local names', () => {
    for (const h of ['localhost', 'LOCALHOST', 'localhost.', 'a.localhost', 'printer.local', 'host.docker.internal']) expect(isBlockedHostname(h)).toBe(true)
    for (const h of ['example.com', 'localhost.example.com', 'calendar.google.com']) expect(isBlockedHostname(h)).toBe(false)
  })
})

describe('checkUrlAllowed', () => {
  const dns = (map: Record<string, { A?: string[]; AAAA?: string[] }>): Resolver => async (host, type) => {
    const r = map[host]?.[type]
    if (!r) throw new Error('no record')
    return r
  }
  const resolver = dns({
    'good.example': { A: ['93.184.216.34'], AAAA: ['2606:2800:220:1::1'] },
    'inner.example': { A: ['10.0.0.5'] },
    'mixed.example': { A: ['93.184.216.34'], AAAA: ['fd00::1'] },
  })

  it('allows a public host and a public IP literal', async () => {
    await expect(checkUrlAllowed('https://good.example/cal.ics', resolver)).resolves.toBeInstanceOf(URL)
    await expect(checkUrlAllowed('http://8.8.8.8/cal.ics', resolver)).resolves.toBeInstanceOf(URL)
  })

  it('rejects private literals, odd IPv4 spellings and localhost', async () => {
    for (const u of ['http://127.0.0.1/', 'http://localhost:8080/x', 'http://[::1]/', 'http://169.254.169.254/latest', 'http://2130706433/', 'http://0x7f.1/', 'http://[::ffff:10.0.0.1]/', 'http://192.168.0.1/']) {
      await expect(checkUrlAllowed(u, resolver), u).rejects.toBeInstanceOf(UnsafeUrlError)
    }
  })

  it('rejects hosts that resolve to a private address, even if one record is public', async () => {
    await expect(checkUrlAllowed('https://inner.example/', resolver)).rejects.toBeInstanceOf(UnsafeUrlError)
    await expect(checkUrlAllowed('https://mixed.example/', resolver)).rejects.toBeInstanceOf(UnsafeUrlError)
  })

  it('rejects hosts that do not resolve and non-http schemes', async () => {
    await expect(checkUrlAllowed('https://nowhere.example/', resolver)).rejects.toBeInstanceOf(UnsafeUrlError)
    await expect(checkUrlAllowed('ftp://good.example/', resolver)).rejects.toBeInstanceOf(UnsafeUrlError)
    await expect(checkUrlAllowed('file:///etc/passwd', resolver)).rejects.toBeInstanceOf(UnsafeUrlError)
    await expect(checkUrlAllowed('not a url', resolver)).rejects.toBeInstanceOf(UnsafeUrlError)
  })

  it('skips the host checks only when allowPrivate is set', async () => {
    await expect(checkUrlAllowed('http://host.docker.internal:8000/c.ics', resolver, { allowPrivate: true })).resolves.toBeInstanceOf(URL)
    await expect(checkUrlAllowed('ftp://host.docker.internal/', resolver, { allowPrivate: true })).rejects.toBeInstanceOf(UnsafeUrlError)
  })
})
