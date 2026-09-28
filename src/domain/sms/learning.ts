import type { SmsRule } from '../models/smsRule'
import { fold } from './normalize'
import type { MovementKind, SmsExtraction, SmsService } from './types'

/**
 * Aprendizagem local do Colar SMS (D61). Não é machine learning: é uma tabela de preferências
 * explícitas, "padrão reconhecido → escolha da pessoa → sugestão".
 *
 * Regra: uma escolha confirmada é só uma **observação** (streak 1). A preferência passa a ser
 * usada como sugestão quando a pessoa confirma **o mesmo valor duas vezes seguidas** para a mesma
 * chave (PROMOTE_AT). Se escolher outra coisa, a preferência antiga deixa logo de ser sugerida e a
 * nova começa do zero (streak 1). Justificação em docs/DECISIONS.md (D61).
 */
export const PROMOTE_AT = 2

export interface Observation {
  kind: SmsRule['kind']
  keyType: SmsRule['keyType']
  key: string
  label: string
  value: string
}

const SERVICE_LABEL: Record<SmsService, string> = {
  electricity: 'Energia',
  water: 'Água',
  airtime: 'Crédito',
  data: 'Dados/Internet',
  health: 'Saúde (farmácia, clínica…)',
  education: 'Educação (escola, propinas…)',
  transport: 'Transporte',
  food: 'Alimentação (supermercado…)',
}

/** Chave de um nome: sem acentos, minúsculas, espaços simples. "Farmácia  X." → "farmacia x". */
export function nameKey(name: string): string {
  return fold(name)
    .replace(/[^a-z0-9& ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** A próxima versão de uma regra depois de uma confirmação. Pura. */
export function nextRule(
  existing: SmsRule | undefined,
  observation: Observation,
  stamp: string,
  createId: () => string,
): SmsRule {
  if (!existing) {
    return { id: createId(), ...observation, streak: 1, updatedAt: stamp }
  }
  const same = existing.value === observation.value
  return {
    ...existing,
    label: observation.label,
    value: observation.value,
    streak: same ? existing.streak + 1 : 1,
    updatedAt: stamp,
  }
}

export function isEstablished(rule: SmsRule): boolean {
  return rule.streak >= PROMOTE_AT
}

/** Procura a preferência estabelecida para uma chave. */
export function findEstablished(
  rules: readonly SmsRule[],
  kind: SmsRule['kind'],
  keyType: SmsRule['keyType'],
  key: string | null,
): SmsRule | undefined {
  if (!key) return undefined
  return rules.find(
    (rule) =>
      rule.kind === kind && rule.keyType === keyType && rule.key === key && isEstablished(rule),
  )
}

export interface ConfirmedChoice {
  kind: MovementKind
  /** Despesa: categoria escolhida. */
  categoryId?: string
  /** Receita: origem escolhida (id). */
  originId?: string
  /** A pessoa respondeu a uma pergunta de tipo (recebido/enviado/depósito). */
  answeredKind: boolean
}

/** O que se pode aprender de uma confirmação: só chaves curtas, nunca o texto do SMS. */
export function observationsFor(extraction: SmsExtraction, choice: ConfirmedChoice): Observation[] {
  const observations: Observation[] = []
  const name = extraction.counterpartyName
  const key = name ? nameKey(name) : ''
  if (choice.kind === 'expense' && choice.categoryId) {
    if (key) {
      observations.push({
        kind: 'category',
        keyType: 'counterparty',
        key,
        label: name ?? key,
        value: choice.categoryId,
      })
    }
    if (extraction.service) {
      observations.push({
        kind: 'category',
        keyType: 'service',
        key: extraction.service,
        label: SERVICE_LABEL[extraction.service],
        value: choice.categoryId,
      })
    }
  }
  if (choice.kind === 'income' && choice.originId && key) {
    observations.push({
      kind: 'origin',
      keyType: 'counterparty',
      key,
      label: name ?? key,
      value: choice.originId,
    })
  }
  if (choice.answeredKind && key) {
    observations.push({
      kind: 'movement',
      keyType: 'counterparty',
      key,
      label: name ?? key,
      value: choice.kind,
    })
  }
  return observations
}

/** Validação de uma regra vinda de uma cópia de segurança (inválidas são ignoradas, D56). */
export function isValidRule(value: unknown): value is SmsRule {
  if (typeof value !== 'object' || value === null) return false
  const rule = value as Record<string, unknown>
  const text = (item: unknown, max = 200) =>
    typeof item === 'string' && item.length > 0 && item.length <= max
  return (
    text(rule.id) &&
    (rule.kind === 'category' || rule.kind === 'origin' || rule.kind === 'movement') &&
    (rule.keyType === 'counterparty' || rule.keyType === 'service') &&
    text(rule.key, 120) &&
    text(rule.label, 120) &&
    text(rule.value) &&
    (rule.kind !== 'movement' ||
      ['expense', 'income', 'transfer'].includes(rule.value as string)) &&
    typeof rule.streak === 'number' &&
    Number.isSafeInteger(rule.streak) &&
    rule.streak >= 1 &&
    text(rule.updatedAt)
  )
}
