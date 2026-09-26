import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { loadSettings } from '../../data/repositories/settingsRepository'
import type { AppSettings } from '../../domain/models/settings'
import { SettingsContext } from './SettingsContext'

type StorageState =
  | { status: 'loading' }
  | { status: 'ready'; settings: AppSettings }
  | { status: 'error' }

/**
 * Abre os dados locais antes de mostrar a aplicação e partilha as configurações.
 * Se falhar, explica e permite tentar novamente.
 */
export function StorageGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StorageState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void loadSettings().then(
      (settings) => {
        if (active) setState({ status: 'ready', settings })
      },
      () => {
        if (active) setState({ status: 'error' })
      },
    )
    return () => {
      active = false
    }
  }, [attempt])

  const context = useMemo(
    () =>
      state.status === 'ready'
        ? { settings: state.settings, reload: () => setAttempt((value) => value + 1) }
        : null,
    [state],
  )

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir os teus dados"
        message="O navegador não permitiu aceder ao armazenamento deste dispositivo. Isto pode acontecer se o armazenamento estiver bloqueado ou cheio."
        onRetry={() => {
          setState({ status: 'loading' })
          setAttempt((value) => value + 1)
        }}
      />
    )
  }

  if (!context) {
    return null
  }

  return <SettingsContext.Provider value={context}>{children}</SettingsContext.Provider>
}
