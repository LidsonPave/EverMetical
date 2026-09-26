import { useEffect, useState, type ReactNode } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { loadSettings } from '../../data/repositories/settingsRepository'

type StorageStatus = 'loading' | 'ready' | 'error'

/** Abre os dados locais antes de mostrar a aplicação. Se falhar, explica e permite tentar novamente. */
export function StorageGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<StorageStatus>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void loadSettings().then(
      () => {
        if (active) setStatus('ready')
      },
      () => {
        if (active) setStatus('error')
      },
    )
    return () => {
      active = false
    }
  }, [attempt])

  if (status === 'loading') {
    return null
  }

  if (status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir os teus dados"
        message="O navegador não permitiu aceder ao armazenamento deste dispositivo. Isto pode acontecer se o armazenamento estiver bloqueado ou cheio."
        onRetry={() => {
          setStatus('loading')
          setAttempt((value) => value + 1)
        }}
      />
    )
  }

  return <>{children}</>
}
