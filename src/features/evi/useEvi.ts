import { useState } from 'react'
import { useOptionalSettings } from '../../app/providers/SettingsContext'
import { isVisible } from '../../domain/evi/guideEngine'
import type { EviMessage, EviState } from '../../domain/evi/types'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { dismissEviMessage, eviStateOf } from '../../domain/services/eviService'

/**
 * Estado da Evi para os ecrãs: lê-o das configurações e fecha dicas. Esconde logo a dica fechada
 * (mesmo sem o StorageGate, como nos testes de ecrãs) e grava em segundo plano.
 */
export function useEvi(context: ServiceContext = defaultContext) {
  const settingsContext = useOptionalSettings()
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const state: EviState = eviStateOf(settingsContext?.settings)

  const visible = (message: EviMessage | null): EviMessage | null =>
    message && !closed.has(message.id) && isVisible(message, state) ? message : null

  const dismiss = (message: EviMessage) => {
    setClosed((previous) => new Set(previous).add(message.id))
    dismissEviMessage(message, context).then(
      () => settingsContext?.reload(),
      () => {
        // Se não gravar, a dica só volta a aparecer da próxima vez: não é grave.
      },
    )
  }

  return { state, visible, dismiss }
}
