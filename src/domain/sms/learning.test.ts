// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { sanitizeSmsRules } from '../backup/backupFormat'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import type { SmsRule } from '../models/smsRule'
import { extractSms } from './extract'
import {
  findEstablished,
  isValidRule,
  nameKey,
  nextRule,
  observationsFor,
  PROMOTE_AT,
  type Observation,
} from './learning'
import { buildProposal, type ProposalContext } from './proposal'

/** Textos [sintético]: parser genérico. */
const FARMACIA = 'M-Pesa: Pagaste 500,00MT a FARMACIA X em 27/09/2026. Ref REF200ABC.'

const stamp = '2026-09-28T10:00:00.000Z'
let id = 0
const createId = () => {
  id += 1
  return `r${id}`
}
const account = (accountId: string, type: Account['type']): Account => ({
  id: accountId,
  name: accountId,
  type,
  status: 'active',
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})
const category = (
  categoryId: string,
  name: string,
  type: Category['type'] = 'expense',
): Category => ({
  id: categoryId,
  groupId: type === 'expense' ? 'g' : null,
  name,
  type,
  icon: '',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})
const context = (rules: SmsRule[]): ProposalContext => ({
  today: '2026-09-28',
  accounts: [account('mpesa', 'mpesa')],
  categories: [
    category('saude', 'Saúde'),
    category('medico', 'Necessidades médicas'),
    category('sal', 'Salário', 'income'),
  ],
  transactions: [],
  transfers: [],
  rules,
})

const observe = (value: string): Observation => ({
  kind: 'category',
  keyType: 'counterparty',
  key: 'farmacia x',
  label: 'FARMACIA X',
  value,
})

describe('aprendizagem local (D61)', () => {
  it('1 — a primeira correcção é só uma observação: ainda não muda a sugestão', () => {
    const rule = nextRule(undefined, observe('medico'), stamp, createId)
    expect(rule.streak).toBe(1)
    expect(findEstablished([rule], 'category', 'counterparty', 'farmacia x')).toBeUndefined()
    expect(buildProposal(extractSms(FARMACIA), context([rule])).categoryId).toEqual({
      value: 'saude',
      source: 'service',
      certainty: 'likely',
    })
  })

  it('2 e 3 — a mesma escolha duas vezes seguidas promove a preferência', () => {
    const first = nextRule(undefined, observe('medico'), stamp, createId)
    const second = nextRule(first, observe('medico'), stamp, createId)
    expect(second.streak).toBe(PROMOTE_AT)
    expect(second.id).toBe(first.id)
    expect(findEstablished([second], 'category', 'counterparty', 'farmacia x')?.value).toBe(
      'medico',
    )
  })

  it('4 — a preferência é usada numa nova proposta, marcada como aprendida', () => {
    const rule = nextRule(
      nextRule(undefined, observe('medico'), stamp, createId),
      observe('medico'),
      stamp,
      createId,
    )
    const proposal = buildProposal(extractSms(FARMACIA), context([rule]))
    expect(proposal.categoryId).toEqual({ value: 'medico', source: 'learned', certainty: 'likely' })
  })

  it('5 — escolher outra coisa tira logo a preferência antiga; a nova recomeça', () => {
    const established = nextRule(
      nextRule(undefined, observe('medico'), stamp, createId),
      observe('medico'),
      stamp,
      createId,
    )
    const changed = nextRule(established, observe('saude'), stamp, createId)
    expect(changed).toMatchObject({ value: 'saude', streak: 1 })
    expect(buildProposal(extractSms(FARMACIA), context([changed])).categoryId.source).toBe(
      'service',
    )
  })

  it('13 — a sugestão aprendida é só um campo sugerido; a categoria apagada é ignorada', () => {
    const rule: SmsRule = { id: 'x', ...observe('apagada'), streak: 5, updatedAt: stamp }
    expect(buildProposal(extractSms(FARMACIA), context([rule])).categoryId.value).toBe('saude')
  })

  it('11 — só se aprendem chaves curtas, nunca o texto do SMS', () => {
    const extraction = extractSms(FARMACIA)
    const observations = observationsFor(extraction, {
      kind: 'expense',
      categoryId: 'medico',
      answeredKind: false,
    })
    expect(observations).toEqual([
      {
        kind: 'category',
        keyType: 'counterparty',
        key: 'farmacia x',
        label: 'FARMACIA X',
        value: 'medico',
      },
      {
        kind: 'category',
        keyType: 'service',
        key: 'health',
        label: 'Saúde (farmácia, clínica…)',
        value: 'medico',
      },
    ])
    const stored = JSON.stringify(observations)
    expect(stored.includes('REF200ABC')).toBe(false)
    expect(stored.includes('500')).toBe(false)
  })

  it('tipo de movimento aprendido só destaca uma opção; a pergunta continua', () => {
    const received = 'M-Pesa: Recebeste 2.000,00MT de NOME em 27/09/2026.'
    const rule: SmsRule = {
      id: 'k',
      kind: 'movement',
      keyType: 'counterparty',
      key: nameKey('NOME'),
      label: 'NOME',
      value: 'transfer',
      streak: 2,
      updatedAt: stamp,
    }
    const proposal = buildProposal(extractSms(received), context([rule]))
    expect(proposal.suggestedKind).toBe('transfer')
    expect(proposal.kind.value).toBeNull()
    expect(proposal.ambiguities).toContainEqual({ kind: 'receivedFrom' })
  })

  it('10 — regras inválidas vindas de uma cópia são reconhecidas', () => {
    expect(isValidRule({ id: 'x', ...observe('medico'), streak: 2, updatedAt: stamp })).toBe(true)
    expect(isValidRule({ id: 'x', ...observe('medico'), streak: 0, updatedAt: stamp })).toBe(false)
    expect(isValidRule({ ...observe('medico'), kind: 'movement', value: 'medico' })).toBe(false)
    expect(isValidRule('lixo')).toBe(false)
  })

  it('10 — na cópia: fica o que é válido, uma regra por chave, nada aponta para o que não existe', () => {
    const categories = context([]).categories
    const good: SmsRule = { id: 'a', ...observe('medico'), streak: 2, updatedAt: stamp }
    const older: SmsRule = {
      ...good,
      id: 'b',
      value: 'saude',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    const kept = sanitizeSmsRules(
      [
        older,
        good,
        'lixo',
        null,
        { ...good, id: 'c', key: 'outra', value: 'categoria-apagada' },
        { ...good, id: 'd', key: 'x'.repeat(500) },
        { ...good, id: 'a', key: 'repetido' },
        { ...good, id: 'e', kind: 'movement', key: 'nome', value: 'transfer' },
      ],
      categories,
    )
    expect(kept.map((rule) => rule.id)).toEqual(['a', 'e'])
    expect(kept[0]?.value).toBe('medico')
    expect(sanitizeSmsRules(undefined, categories)).toEqual([])
    expect(sanitizeSmsRules({ nao: 'lista' }, categories)).toEqual([])
  })
})
