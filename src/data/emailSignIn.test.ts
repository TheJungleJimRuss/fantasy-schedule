import { describe, expect, it, vi } from 'vitest'
import { accountLabel, changeUsernameUsing, emailOnlyPassword, signInWithEmailUsing, usernameToEmail, type PasswordAuth, type UsernameChanger } from './emailSignIn'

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

describe('usernameToEmail', () => {
  it('maps a username to one hidden placeholder email, ignoring case and spaces', () => {
    expect(usernameToEmail('  Pat_99 ')).toBe(usernameToEmail('pat_99'))
    expect(usernameToEmail('pat_99')).toMatch(/@/)
  })

  it('passes a typed email through so older accounts still sign in', () => {
    expect(usernameToEmail(' Pat@Example.com ')).toBe('pat@example.com')
  })

  it('rejects usernames that are too short or use other characters', () => {
    expect(() => usernameToEmail('ab')).toThrow(/username/i)
    expect(() => usernameToEmail('pat smith')).toThrow(/username/i)
  })
})

describe('accountLabel', () => {
  it('shows the username for a username account and the email for an older one', () => {
    expect(accountLabel(usernameToEmail('pat_99'))).toBe('pat_99')
    expect(accountLabel('pat@example.com')).toBe('pat@example.com')
    expect(accountLabel(undefined)).toBe('')
  })
})

describe('changeUsernameUsing', () => {
  function changer(renameResult: unknown = { error: null }, signInResult: unknown = ok) {
    return {
      rename: vi.fn().mockResolvedValue(renameResult),
      signInWithPassword: vi.fn().mockResolvedValue(signInResult),
    } as unknown as UsernameChanger & { rename: ReturnType<typeof vi.fn>; signInWithPassword: ReturnType<typeof vi.fn> }
  }

  it('renames, then signs in again with the new username and its password', async () => {
    const api = changer()
    await changeUsernameUsing(api, ' New_Name ')
    const email = usernameToEmail('new_name')
    expect(api.rename).toHaveBeenCalledWith('new_name')
    expect(api.signInWithPassword).toHaveBeenCalledWith({ email, password: emailOnlyPassword(email) })
  })

  it('refuses an email as the new username', async () => {
    const api = changer()
    await expect(changeUsernameUsing(api, 'pat@example.com')).rejects.toThrow(/username/i)
    expect(api.rename).not.toHaveBeenCalled()
  })

  it('says when the username is taken, without signing in', async () => {
    const api = changer({ error: { message: 'dup', code: '23505' } })
    await expect(changeUsernameUsing(api, 'taken')).rejects.toThrow(/taken/)
    expect(api.signInWithPassword).not.toHaveBeenCalled()
  })

  it('passes other rename errors through', async () => {
    const api = changer({ error: { message: 'Not signed in.', code: '28000' } })
    await expect(changeUsernameUsing(api, 'pat_99')).rejects.toThrow('Not signed in.')
  })
})
