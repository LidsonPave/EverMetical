import { useEffect, useState } from 'react'
import {
  clearAuthSession,
  configuredAuth,
  readAuthSession,
  validateRemoteSession,
  type AuthSession,
} from '../auth/supabaseAuth'

export interface AccountSessionState {
  /** Sessão guardada; null se não há conta ligada. */
  session: AuthSession | null
  /** Sem Internet ou sem servidor: os dados locais continuam disponíveis. */
  offline: boolean
}

/**
 * A conta é opcional: esta sessão nunca decide se os dados locais abrem.
 * Valida a sessão em segundo plano; uma sessão revogada só desliga a conta.
 */
export function useAccountSession(): AccountSessionState {
  const [session, setSession] = useState<AuthSession | null>(() => readAuthSession())
  const [offline, setOffline] = useState(false)
  const [tick, setTick] = useState(0)
  const uid = session?.user.id ?? null

  useEffect(() => {
    const changed = () => {
      setSession(readAuthSession())
      setOffline(false)
      setTick((n) => n + 1)
    }
    const online = () => setTick((n) => n + 1)
    const gone = () => setOffline(true)
    window.addEventListener('evermetical:account-changed', changed)
    window.addEventListener('online', online)
    window.addEventListener('offline', gone)
    return () => {
      window.removeEventListener('evermetical:account-changed', changed)
      window.removeEventListener('online', online)
      window.removeEventListener('offline', gone)
    }
  }, [])

  useEffect(() => {
    const config = configuredAuth()
    if (!config || !uid) return
    let active = true
    void validateRemoteSession(config).then(
      (validated) => {
        if (!active) return
        if (validated) {
          setSession(validated)
          setOffline(false)
        } else {
          setSession(null)
        }
      },
      (error: unknown) => {
        if (!active) return
        if (error instanceof Error && error.message.startsWith('Sem ligação ao servidor.')) {
          setOffline(true)
          return
        }
        // Sessão inválida ou revogada: desliga só a conta; os dados locais não se tocam.
        clearAuthSession()
        setSession(null)
      },
    )
    return () => {
      active = false
    }
  }, [uid, tick])

  return { session, offline }
}
