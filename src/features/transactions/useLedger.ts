import { useCallback, useEffect, useState } from 'react'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { loadLedger, type Ledger } from '../../domain/services/ledgerService'

export type LedgerState =
  | { status: 'loading' }
  | { status: 'ready'; ledger: Ledger }
  | { status: 'error' }

/** Lê contas, categorias e movimentos; `reload` volta a ler (ex.: depois de um erro). */
export function useLedger(context: ServiceContext = defaultContext) {
  const [state, setState] = useState<LedgerState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void loadLedger(context).then(
      (ledger) => {
        if (active) setState({ status: 'ready', ledger })
      },
      () => {
        if (active) setState({ status: 'error' })
      },
    )
    return () => {
      active = false
    }
  }, [context, attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])

  return { state, reload }
}
