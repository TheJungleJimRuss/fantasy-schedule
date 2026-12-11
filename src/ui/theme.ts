/* Colour scheme preference: System (follow the device), Light or Dark.
   Stored in localStorage; applied as data-theme on <html>. index.html runs the same logic inline before first paint. */

export type ThemePref = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'fs.theme'
export const THEME_PREFS: readonly ThemePref[] = ['system', 'light', 'dark']

/** Browser theme-color per scheme (matches --color-bg). */
const META_COLOR: Record<Theme, string> = { light: '#f7f3fa', dark: '#1a1520' }

export function parseThemePref(raw: string | null | undefined): ThemePref {
  return raw === 'light' || raw === 'dark' ? raw : 'system'
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): Theme {
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function readThemePref(): ThemePref {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY))
  } catch {
    return 'system'
  }
}

export function applyTheme(pref: ThemePref = readThemePref()): void {
  const theme = resolveTheme(pref, darkQuery().matches)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme])
}

export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, pref)
  } catch {
    /* storage blocked: still apply for this visit */
  }
  applyTheme(pref)
}

/** Apply now and keep System in step with the device. */
export function initTheme(): void {
  applyTheme()
  darkQuery().addEventListener('change', () => applyTheme())
}
