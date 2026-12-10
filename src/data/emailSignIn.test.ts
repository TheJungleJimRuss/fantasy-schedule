import { describe, expect, it, vi } from 'vitest'
import { emailOnlyPassword, signInWithEmailUsing, type PasswordAuth } from './emailSignIn'

const ok = { data: { user: {}, session: {} }, error: null }
const err = (code: string) => ({ data: { user: null, session: null }, error: Object.assign(new Error(code), { code }) })

function fakeAuth(signIn: unknown, signUp: unknown = ok) {
  return {
    signInWithPassword: vi.fn().mockResolvedValue(signIn),
    signUp: vi.fn().mockResolvedValue(signUp),
  } as unknown as PasswordAuth & { signInWithPassword: ReturnType<typeof vi.fn>; signUp: ReturnType<typeof vi.fn> }
}

describe('emailOnlyPassword', () => {
  it('is the same for any casing or spacing of one email', () => {
    expect(emailOnlyPassword('  Pat@Example.com ')).toBe(emailOnlyPassword('pat@example.com'))
  })
})

describe('signInWithEmailUsing', () => {
  it('signs in an existing user without signing up', async () => {
    const auth = fakeAuth(ok)
    await signInWithEmailUsing(auth, ' Pat@Example.com')
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'pat@example.com', password: emailOnlyPassword('pat@example.com') })
    expect(auth.signUp).not.toHaveBeenCalled()
  })

  it('creates an account for a new email', async () => {
    const auth = fakeAuth(err('invalid_credentials'))
    await signInWithEmailUsing(auth, 'new@example.com')
    expect(auth.signUp).toHaveBeenCalledWith({ email: 'new@example.com', password: emailOnlyPassword('new@example.com') })
  })

  it('explains an older account that has a different password', async () => {
    const auth = fakeAuth(err('invalid_credentials'), err('user_already_exists'))
    await expect(signInWithEmailUsing(auth, 'old@example.com')).rejects.toThrow(/older account/)
  })

  it('fails clearly when sign-up still needs email confirmation', async () => {
    const auth = fakeAuth(err('invalid_credentials'), { data: { user: {}, session: null }, error: null })
    await expect(signInWithEmailUsing(auth, 'new@example.com')).rejects.toThrow(/Confirm email/)
  })

  it('passes other sign-in errors through', async () => {
    const auth = fakeAuth(err('over_request_rate_limit'))
    await expect(signInWithEmailUsing(auth, 'a@b.co')).rejects.toThrow('over_request_rate_limit')
    expect(auth.signUp).not.toHaveBeenCalled()
  })
})
