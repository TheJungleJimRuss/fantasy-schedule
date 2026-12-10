import { describe, expect, it } from 'vitest'
import { parseAuthRedirectError, stripAuthRedirectError } from './authRedirect'

const BASE = 'https://example.github.io/fantasy-schedule/'
const EXPIRED =
  BASE +
  '?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired' +
  '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb='

describe('parseAuthRedirectError', () => {
  it('returns null for a normal route', () => {
    expect(parseAuthRedirectError(BASE + '#/g/123')).toBeNull()
    expect(parseAuthRedirectError(BASE + '?code=abc#/')).toBeNull()
  })

  it('reads an expired link from search and hash', () => {
    expect(parseAuthRedirectError(EXPIRED)?.code).toBe('otp_expired')
    expect(parseAuthRedirectError(EXPIRED)?.message).toMatch(/expired or was already used/)
  })

  it('reads an error carried only in the hash', () => {
    const err = parseAuthRedirectError(BASE + '#error=server_error&error_description=Boom')
    expect(err).toEqual({ code: 'server_error', message: 'Boom' })
  })
})

describe('stripAuthRedirectError', () => {
  it('leaves the home route with no error params', () => {
    expect(stripAuthRedirectError(EXPIRED)).toBe(BASE + '#/')
  })

  it('keeps unrelated params and routes', () => {
    expect(stripAuthRedirectError(BASE + '?x=1#/join/abc')).toBe(BASE + '?x=1#/join/abc')
  })
})
