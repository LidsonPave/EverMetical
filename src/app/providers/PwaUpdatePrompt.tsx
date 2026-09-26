import { useRegisterSW } from 'virtual:pwa-register/react'
import { UpdatePrompt } from '../../components/feedback/UpdatePrompt'

/** Liga o service worker (vite-plugin-pwa) ao aviso de nova versão. */
export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <UpdatePrompt
      needRefresh={needRefresh}
      offlineReady={offlineReady}
      onUpdate={() => {
        void updateServiceWorker(true)
      }}
      onDismiss={() => {
        setNeedRefresh(false)
        setOfflineReady(false)
      }}
    />
  )
}
