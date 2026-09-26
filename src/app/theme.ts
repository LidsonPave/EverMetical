import { useEffect } from 'react'
import type { ThemePreference } from '../domain/models/settings'

/** Cópia do tema no localStorage, só para o index.html o aplicar antes de a app abrir (sem flash). */
export const THEME_STORAGE_KEY = 'evermetical-theme'

const THEME_COLORS = { light: '#F8FAFC', dark: '#0E1719' } as const
const DARK_QUERY = '(prefers-color-scheme: dark)'

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): 'light' | 'dark' {
  if (preference === 'system') return systemDark ? 'dark' : 'light'
  return preference
}

/** Aplica o tema (D25): `data-theme` no <html> e a cor da barra do sistema. */
export function applyTheme(preference: ThemePreference): void {
  const theme = resolveTheme(preference, systemPrefersDark())
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Sem localStorage o tema continua certo; só pode piscar ao abrir.
  }
}

/** Mantém o tema aplicado; no Automático, acompanha as mudanças do telemóvel. */
export function useTheme(preference: ThemePreference): void {
  useEffect(() => {
    applyTheme(preference)
    if (preference !== 'system' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(DARK_QUERY)
    const onChange = () => applyTheme(preference)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [preference])
}
