/** Key and values are also used by the inline script in index.html; keep them in sync. */
const STORAGE_KEY = 'habit-tracker:theme'
const GROUND = { light: '#fafaf9', dark: '#121214' }

export const isDark = () => document.documentElement.dataset.theme === 'dark'

/**
 * Switches the colors of the whole app. The setting itself belongs to the
 * account (F19); this device only remembers it, so the next start and the
 * login page have the right colors before the server has answered.
 */
export function applyTheme(darkMode: boolean): void {
  const theme = darkMode ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', GROUND[theme])
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be blocked; the theme then starts light and changes with the session
  }
}
