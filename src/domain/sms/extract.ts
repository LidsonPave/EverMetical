import { extractAmounts } from './amounts'
import { extractDateTime } from './dates'
import { detectOperation, detectService, NON_FINANCIAL, refineWithService } from './keywords'
import { normalizeSms } from './normalize'
import { extractCounterparty, extractPhone, extractReference } from './parties'
import { detectProvider, providerById } from './providers'
import type { Direction, SmsExtraction, SmsOperation } from './types'

const EXPENSE_OPERATIONS: ReadonlySet<SmsOperation> = new Set([
  'payment',
  'merchant_payment',
  'utility_electricity',
  'utility_water',
  'airtime',
  'data',
])

/**
 * Etapas 1–8 do pipeline (SMS §4): só o texto, sem o estado da pessoa. Puro e determinístico.
 * Um template real do operador, quando existir, tem prioridade; senão, parser genérico.
 */
export function extractSms(input: string): SmsExtraction {
  const { text, folded } = normalizeSms(input)
  const provider = detectProvider(folded)

  const template = providerById(provider)?.templates.find((candidate) =>
    candidate.pattern.test(text),
  )

  const amounts = extractAmounts(text, folded)
  const { date, time } = extractDateTime(folded)
  const service = detectService(folded)
  const counterpartyName = extractCounterparty(text)

  let operation: SmsOperation
  let direction: Direction
  if (template) {
    operation = template.operation
    direction = detectOperation(folded).direction
  } else if (NON_FINANCIAL.some((regex) => regex.test(folded)) && amounts.length === 0) {
    operation = 'non_financial'
    direction = 'unknown'
  } else {
    const detected = detectOperation(folded)
    operation = refineWithService(detected.operation, service)
    direction = EXPENSE_OPERATIONS.has(operation) ? 'out' : detected.direction
  }

  // Vários "M-Pesa:"/"Confirmado" ou datas diferentes: parece mais do que um SMS (DS6).
  const headers = folded.match(/\b(?:m-?pesa|e-?mola|m-?kesh)\s*:|\bconfirmad[oa]\b/g)?.length ?? 0

  return {
    provider,
    templateId: template?.id ?? null,
    operation,
    direction,
    amounts,
    date,
    time,
    counterpartyName,
    counterpartyPhone: extractPhone(text),
    reference: extractReference(text, folded),
    service,
    multiple: headers > 1 || amounts.filter((amount) => amount.role === 'main').length > 3,
  }
}
