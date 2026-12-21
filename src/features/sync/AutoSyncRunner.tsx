import { useEffect, useRef, useState } from 'react'
import type { ServiceContext } from '../../domain/services/context'
import { useSettings } from '../../app/providers/SettingsContext'
import {
  getSyncState,
  isAutoSyncOn,
  subscribeSync,
  syncOnce,
  turnOffAutoSync,
} from './autoSyncService'

/** Sincroniza enquanto a conta está aberta e desbloqueada; não armazena a frase-passe no disco. */
export function AutoSyncRunner({ uid, context }: { uid: string; context: ServiceContext }) {
  const { reload } = useSettings()
  const [, force] = useState(0)
  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    const unsubscribe = subscribeSync(() => force((value) => value + 1))
    const run = () => {
      if (!isAutoSyncOn(uid) || document.visibilityState === 'hidden') return
      void syncOnce(uid, context, () => reloadRef.current()).catch(() => {
        /* estado visível nas Configurações */
      })
    }
    // A sincronização nunca continua depois de mudar de conta ou sair deste ecrã.
    window.addEventListener('online', run)
    window.addEventListener('focus', run)
    document.addEventListener('visibilitychange', run)
    const tick = window.setInterval(run, 25_000)
    return () => {
      unsubscribe()
      window.clearInterval(tick)
      window.removeEventListener('online', run)
      window.removeEventListener('focus', run)
      document.removeEventListener('visibilitychange', run)
      turnOffAutoSync(uid)
    }
  }, [uid, context])
  const status = getSyncState(uid)
  return status.kind === 'conflict' ? (
    <div
      role="alert"
      className="border-b border-danger bg-surface px-4 py-2 text-center text-sm text-danger"
    >
      Sincronização em pausa: há alterações diferentes em dois dispositivos. Consulta o cofre nas
      Configurações.
    </div>
  ) : null
}
