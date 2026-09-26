import { describe, expect, it } from 'vitest'
import { applyTheme, resolveTheme, THEME_STORAGE_KEY } from './theme'

describe('tema (D25)', () => {
  it('Automático segue o telemóvel; Claro e Escuro são fixos', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('aplica no <html> e guarda a escolha para a próxima abertura', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
