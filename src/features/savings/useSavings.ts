import { useCallback, useEffect, useState } from 'react'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { loadSavings, type SavingsData } from '../../domain/services/savingsService'

export type SavingsState =
  | { status: 'loading' }
  | { status: 'ready'; data: SavingsData }
  | { status: 'error' }

/** Lê desafios, depósitos e saldos; `reload` volta a ler depois de gravar. */
export function useSavings(context: ServiceContext = defaultContext) {
  const [state, setState] = useState<SavingsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void loadSavings(context).then(
      (data) => {
        if (active) setState({ status: 'ready', data })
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
    setAttempt((value) => value + 1)
  }, [])

  return { state, reload }
}
