import { nextRule, PROMOTE_AT, type Observation } from '../sms/learning'
import type { AppSettings } from '../models/settings'
import type { SmsRule } from '../models/smsRule'
import { defaultContext, guardStorage, timestampOf, type ServiceContext } from './context'
import { updateSettings } from './settingsService'

/**
 * Preferências aprendidas do Colar SMS (D61): locais, visíveis nas Configurações e apagáveis.
 * Nunca mexem em movimentos: só mudam a sugestão da próxima proposta.
 */

export function isSmsLearningOn(
  settings: Pick<AppSettings, 'smsLearning'> | null | undefined,
): boolean {
  return settings?.smsLearning !== false
}

export async function loadSmsRules(context: ServiceContext = defaultContext): Promise<SmsRule[]> {
  return guardStorage(() => context.database.smsRules.toArray())
}

/**
 * Regista observações de uma confirmação. Chamado dentro da transacção de confirmSmsImport
 * (tabela smsRules incluída), só com as sugestões personalizadas ligadas.
 */
export async function recordObservations(
  observations: readonly Observation[],
  context: ServiceContext,
): Promise<void> {
  const { database } = context
  const stamp = timestampOf(context)
  for (const observation of observations) {
    const existing = await database.smsRules
      .where('[kind+keyType+key]')
      .equals([observation.kind, observation.keyType, observation.key])
      .first()
    await database.smsRules.put(nextRule(existing, observation, stamp, context.createId))
  }
}

/** Liga ou desliga as sugestões personalizadas. Desligar não apaga o que já foi aprendido. */
export async function setSmsLearning(
  enabled: boolean,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  return updateSettings((current) => ({ ...current, smsLearning: enabled }), context)
}

/** "Apagar preferências aprendidas". */
export async function deleteSmsRules(context: ServiceContext = defaultContext): Promise<void> {
  await guardStorage(() => context.database.smsRules.clear())
}

export interface SmsPreferenceView {
  id: string
  /** "FARMACIA X" */
  label: string
  /** "Necessidades médicas", "Transferência entre contas"… */
  value: string
  established: boolean
}

const MOVEMENT_LABEL: Record<string, string> = {
  expense: 'Gasto',
  income: 'Receita',
  transfer: 'Transferência entre contas',
}

/** O que está aprendido, em texto para as Configurações. */
export async function loadSmsPreferences(
  context: ServiceContext = defaultContext,
): Promise<SmsPreferenceView[]> {
  const { database } = context
  return guardStorage(async () => {
    const [rules, categories] = await Promise.all([
      database.smsRules.toArray(),
      database.categories.toArray(),
    ])
    return rules
      .map((rule) => ({
        id: rule.id,
        label: rule.label,
        value:
          rule.kind === 'movement'
            ? (MOVEMENT_LABEL[rule.value] ?? rule.value)
            : (categories.find((category) => category.id === rule.value)?.name ?? '—'),
        established: rule.streak >= PROMOTE_AT,
      }))
      .sort(
        (a, b) =>
          Number(b.established) - Number(a.established) || a.label.localeCompare(b.label, 'pt'),
      )
  })
}
