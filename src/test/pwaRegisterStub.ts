import { useState } from 'react'

/** Substituto de `virtual:pwa-register/react` nos testes: nunca há actualização pendente. */
export function useRegisterSW() {
  const needRefresh = useState(false)
  const offlineReady = useState(false)
  return { needRefresh, offlineReady, updateServiceWorker: () => Promise.resolve() }
}
