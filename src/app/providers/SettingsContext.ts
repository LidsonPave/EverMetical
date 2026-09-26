import { createContext, useContext } from 'react'
import type { AppSettings } from '../../domain/models/settings'

export interface SettingsContextValue {
  settings: AppSettings
  /** Volta a ler as configurações (ex.: depois de concluir o primeiro acesso). */
  reload: () => void
}

export const SettingsContext = createContext<SettingsContextValue | null>(null)

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext)
  if (!value) {
    throw new Error('useSettings tem de ser usado dentro de StorageGate')
  }
  return value
}

/** Versão tolerante, para componentes que também aparecem fora do StorageGate (ex.: testes). */
export function useOptionalSettings(): SettingsContextValue | null {
  return useContext(SettingsContext)
}
