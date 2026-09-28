import { extractAmounts, parseSmsAmount } from './amounts'
import { dateFromDmy, extractDateTime, to24h } from './dates'
import { detectOperation, detectService, NON_FINANCIAL, refineWithService } from './keywords'
import { detectFamily } from './families'
import { fold, normalizeSms } from './normalize'
import { extractCounterparty, extractPhone, extractReference, normalizePhone } from './parties'
import { detectProvider, detectTemplate } from './providers'
import type { AmountCandidate, Direction, SmsExtraction, SmsOperation } from './types'

const EXPENSE_OPERATIONS: ReadonlySet<SmsOperation> = new Set([
  'payment',
  'merchant_payment',
  'utility_electricity',
  'utility_water',
  'airtime',
  'data',
])

/** Vários "M-Pesa:", "Confirmado" ou "ID da transacao": parece mais do que um SMS (DS6). */
function countHeaders(folded: string): number {
  return (
    folded.match(/\b(?:m-?pesa|e-?mola|m-?kesh)\s*:|\bconfirmad[oa]\b|\bid da transacao\b/g)
      ?.length ?? 0
  )
}

/**
 * Com um template real (D62): os campos vêm dos grupos do padrão, que batem com o texto inteiro.
 * Devolve `null` se um grupo obrigatório não fizer sentido — aí vale o parser genérico.
 */
function fromTemplate(text: string, folded: string): SmsExtraction | null {
  const found = detectTemplate(text)
  if (!found) return null
  const { provider, template, groups } = found
  const amounts: AmountCandidate[] = []
  const roles = [
    ['amount', 'main'],
    ['fee', 'fee'],
    ['balance', 'balance'],
  ] as const
  for (const [group, role] of roles) {
    const token = groups[group]
    if (token === undefined) continue
    const parsed = parseSmsAmount(token)
    if (!parsed) return null
    if (role !== 'main' && parsed.value === 0) continue
    amounts.push({ value: parsed.value, role, ambiguous: parsed.ambiguous, index: amounts.length })
  }
  if (amounts[0]?.role !== 'main' || amounts[0].value === 0) return null
  const date = groups.date ? dateFromDmy(groups.date) : null
  const time = groups.time ? to24h(groups.time, groups.ampm) : null
  const name = groups.name?.trim().replace(/\s+/g, ' ')
  return {
    provider: provider.id,
    templateId: template.id,
    operation: template.operation,
    direction: template.direction,
    amounts,
    date,
    time,
    counterpartyName: name && name.length >= 2 ? name : null,
    counterpartyPhone: groups.phone ? normalizePhone(groups.phone) : null,
    familyId: null,
    reference: groups.ref ? groups.ref.toUpperCase() : null,
    service: template.service ?? detectService(folded),
    multiple: countHeaders(folded) > 1,
  }
}

/**
 * Etapas 1–8 do pipeline (SMS §4): só o texto, sem o estado da pessoa. Puro e determinístico.
 * Ordem: template real que reconhece o SMS inteiro (D62) → estrutura do operador com a frase do
 * meio lida por palavras-chave (D63) → parser genérico.
 */
export function extractSms(input: string): SmsExtraction {
  const { text, folded } = normalizeSms(input)
  const templated = fromTemplate(text, folded)
  if (templated) return templated

  const keywordProvider = detectProvider(folded)
  const found = detectFamily(text)
  // Se o texto nomeia outro operador, a estrutura não manda.
  const family =
    found && (keywordProvider === 'unknown' || keywordProvider === found.family.provider)
      ? found
      : null
  const provider = family?.family.provider ?? keywordProvider
  // Com a estrutura conhecida, a operação lê-se só na frase do meio (o rodapé não conta).
  const scope = family ? fold(family.body) : folded

  const amounts = extractAmounts(text, folded)
  const { date, time } = extractDateTime(folded)
  const service = detectService(scope)
  const counterpartyName = extractCounterparty(family ? family.body : text)

  let operation: SmsOperation
  let direction: Direction
  if (NON_FINANCIAL.some((regex) => regex.test(folded)) && amounts.length === 0) {
    operation = 'non_financial'
    direction = 'unknown'
  } else {
    const detected = detectOperation(scope)
    operation = refineWithService(detected.operation, service)
    direction = EXPENSE_OPERATIONS.has(operation) ? 'out' : detected.direction
  }

  const headers = countHeaders(folded)

  return {
    provider,
    templateId: null,
    familyId: family?.family.id ?? null,
    operation,
    direction,
    amounts,
    date,
    time,
    counterpartyName,
    counterpartyPhone: extractPhone(text),
    reference: family ? family.ref.toUpperCase() : extractReference(text, folded),
    service,
    multiple: headers > 1 || amounts.filter((amount) => amount.role === 'main').length > 3,
  }
}
