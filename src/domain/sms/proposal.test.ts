// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { plainText } from '../evi/guideEngine'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import type { Transaction } from '../models/transaction'
import { extractSms } from './extract'
import { choiceQuestion, fieldHint, smsMessage } from './present'
import { buildProposal, type ProposalContext } from './proposal'

/** Textos [sintético]: parser genérico (nunca confiança alta sem template real). */

const stamp = '2026-09-01T10:00:00.000Z'
const account = (id: string, name: string, type: Account['type']): Account => ({
  id,
  name,
  type,
  status: 'active',
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})
const category = (id: string, name: string, type: Category['type'] = 'expense'): Category => ({
  id,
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

function context(extra: Partial<ProposalContext> = {}): ProposalContext {
  return {
    today: '2026-09-28',
    accounts: [
      account('carteira', 'Carteira', 'cash'),
      account('mpesa', 'M-Pesa', 'mpesa'),
      account('bci', 'BCI', 'bank'),
    ],
    categories: [
      category('comida', 'Alimentação'),
      category('luz', 'Energia/Água'),
      category('com', 'Comunicação'),
      category('saude', 'Saúde'),
      category('sal', 'Salário', 'income'),
    ],
    transactions: [],
    transfers: [],
    ...extra,
  }
}

const propose = (text: string, extra: Partial<ProposalContext> = {}) =>
  buildProposal(extractSms(text), context(extra))
const money = (value: number) => `${value / 100} MT`
const name = (id: string | null) =>
  ({ mpesa: 'M-Pesa', bci: 'BCI', carteira: 'Carteira' })[id ?? ''] ?? ''

describe('proposta (SMS §6–§8)', () => {
  it('C6 Credelec: despesa em Energia/Água, confiança média (genérico)', () => {
    const proposal = propose('M-Pesa: Compra de Credelec 500,00MT em 27/09/2026. Ref REF128ABC.')
    expect(proposal.kind).toEqual({ value: 'expense', source: 'sms', certainty: 'likely' })
    expect(proposal.amount.value).toBe(50000)
    expect(proposal.accountId.value).toBe('mpesa')
    expect(proposal.categoryId).toEqual({ value: 'luz', source: 'service', certainty: 'likely' })
    expect(proposal.description.value).toBe('Energia')
    expect(proposal.confidence).toBe('medium')
    expect(proposal.ambiguities).toEqual([])
    expect(plainText(smsMessage(proposal, name, null, '2026-09-28').text, money)).toBe(
      'Parece que compraste energia no valor de 500 MT.',
    )
  })

  it('C1 recebido: pergunta se foi entre contas, receita ou empréstimo', () => {
    const proposal = propose('M-Pesa: Recebeste 2.000,00MT de NOME em 27/09/2026. Ref REF123ABC.')
    expect(proposal.kind.value).toBeNull()
    expect(proposal.ambiguities).toEqual([{ kind: 'receivedFrom' }])
    const question = choiceQuestion({ kind: 'receivedFrom' }, proposal)
    expect(question?.options.map((option) => option.label)).toEqual([
      'Entre as minhas contas',
      'Recebi dinheiro',
      'Foi um empréstimo',
    ])
  })

  it('C3 transferência própria: M-Pesa → BCI, sem categoria', () => {
    const proposal = propose(
      'M-Pesa: Transferiste 1.000,00MT para conta bancaria BCI em 27/09/2026.',
    )
    expect(proposal.kind.value).toBe('transfer')
    expect(proposal.accountId.value).toBe('mpesa')
    expect(proposal.toAccountId.value).toBe('bci')
    expect(proposal.categoryId.value).toBeNull()
    expect(plainText(smsMessage(proposal, name, null, '2026-09-28').text, money)).toBe(
      'Parece que passaste 1000 MT de M-Pesa para BCI. É uma transferência: não é receita nem despesa.',
    )
  })

  it('C5 levantamento: transferência para a Carteira + taxa separada', () => {
    const proposal = propose('M-Pesa: Levantamento de 1.500,00MT em 27/09/2026. Taxa 30,00MT.')
    expect(proposal.kind.value).toBe('transfer')
    expect(proposal.toAccountId.value).toBe('carteira')
    expect(proposal.fee.value).toBe(3000)
  })

  it('C7 sem a categoria da intenção: pergunta, não cria', () => {
    const proposal = propose('M-Pesa: Pagamento de agua 300,00MT em 27/09/2026.', {
      categories: [category('comida', 'Alimentação')],
    })
    expect(proposal.categoryId.value).toBeNull()
    const ambiguity = proposal.ambiguities.find((item) => item.kind === 'category')
    expect(ambiguity).toEqual({ kind: 'category', missingIntent: 'utilities' })
    expect(ambiguity && fieldHint(ambiguity)).toBe(
      'Não tens a categoria Energia/Água. Escolhe outra ou cria-a nos Orçamentos.',
    )
  })

  it('C11 incompleto: confiança baixa · C12 não financeiro: nenhuma', () => {
    expect(propose('Transacao confirmada. 450,00MT.').confidence).toBe('low')
    const otp = propose('O teu codigo de verificacao e 123456.')
    expect(otp.confidence).toBe('none')
    expect(plainText(smsMessage(otp, name, null, '2026-09-28').text, money)).toBe(
      'Este SMS não é um movimento de dinheiro.',
    )
  })

  it('C13 valor ambíguo: baixa confiança e pede para confirmar o valor', () => {
    const proposal = propose('M-Pesa: Pagaste 1.5MT a NOME em 27/09/2026.')
    expect(proposal.confidence).toBe('low')
    expect(proposal.ambiguities).toContainEqual({ kind: 'amount' })
  })

  it('C14 sem data: hoje, como sugestão a confirmar', () => {
    const proposal = propose('M-Pesa: Pagaste 200,00MT a NOME.')
    expect(proposal.date).toEqual({ value: '2026-09-28', source: 'default', certainty: 'guess' })
    expect(proposal.ambiguities).toContainEqual({ kind: 'date', reason: 'missing' })
  })

  it('C15 conta não identificada: sem conta M-Pesa, pergunta', () => {
    const proposal = propose('M-Pesa: Pagaste 200,00MT a NOME em 27/09/2026.', {
      accounts: [account('carteira', 'Carteira', 'cash')],
    })
    expect(proposal.accountId.value).toBeNull()
    expect(proposal.ambiguities).toContainEqual({ kind: 'account' })
  })

  it('C16 parecido com um movimento já registado (sem referência)', () => {
    const existing: Transaction = {
      id: 't1',
      type: 'expense',
      amount: -20000,
      accountId: 'mpesa',
      categoryId: 'comida',
      date: '2026-09-27',
      createdAt: stamp,
      updatedAt: stamp,
    }
    const proposal = propose('M-Pesa: Pagaste 200,00MT a NOME em 27/09/2026.', {
      transactions: [existing],
    })
    expect(proposal.similar).toEqual({ date: '2026-09-27' })
    expect(plainText(smsMessage(proposal, name, '2026-09-27', '2026-09-28').text, money)).toBe(
      'Já registaste este movimento ontem. Não o registo outra vez.',
    )
  })

  it('o parser genérico nunca chega a confiança alta', () => {
    const texts = [
      'M-Pesa: Compra de Credelec 500,00MT em 27/09/2026. Ref REF128ABC.',
      'M-Pesa: Pagaste 750,00MT a FARMACIA X em 27/09/2026.',
      'M-Pesa: Transferiste 1.000,00MT para conta bancaria BCI em 27/09/2026.',
    ]
    for (const text of texts) expect(propose(text).confidence).not.toBe('high')
  })
})
