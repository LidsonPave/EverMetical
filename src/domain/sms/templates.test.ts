// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import { extractSms } from './extract'
import { buildProposal, type ProposalContext } from './proposal'
import { choiceQuestion, smsMessage } from './present'
import { plainText } from '../evi/guideEngine'
import { formatMoney } from '../money'

/**
 * Fase 4 — templates de operadores a partir de SMS **reais** (D62). A estrutura é a do SMS
 * original; só os dados pessoais foram trocados: nome → NOME, telefone → 258840000000,
 * referência e contador → caracteres do mesmo tipo e tamanho.
 */
const MPESA_RECEIVED =
  'Confirmado ABC1DEF23G4. Recebeste 130.00MT de 258840000000 - NOME aos 28/9/26 as 11:09 AM. O teu novo saldo M-Pesa e de 131.00MT. Em caso de duvida, liga 100. M-Pesa e facil!'
const EMOLA_CREDELEC =
  'ID da transacao: BP260926.0947.X00000. Efetuou o pagamento Credelec com um valor de 10 MT para o contador 00000000000 as 09:47:48 26/09/2026. Saldo: 0.50 MT. Obrigado!'

const stamp = '2026-09-28T10:00:00.000Z'
const account = (id: string, type: Account['type']): Account => ({
  id,
  name: id,
  type,
  status: 'active',
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})
const category = (id: string, name: string): Category => ({
  id,
  groupId: 'g',
  name,
  type: 'expense',
  icon: '',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})
const context: ProposalContext = {
  today: '2026-09-28',
  accounts: [account('mpesa', 'mpesa'), account('emola', 'emola'), account('carteira', 'cash')],
  categories: [category('energia', 'Energia/Água')],
  transactions: [],
  transfers: [],
}

describe('M-Pesa: dinheiro recebido (amostra real)', () => {
  it('lê valor, saldo, nome, telefone, referência, data e hora', () => {
    const sms = extractSms(MPESA_RECEIVED)
    expect(sms).toMatchObject({
      provider: 'mpesa',
      templateId: 'mpesa.received.v1',
      operation: 'received',
      direction: 'in',
      date: '2026-09-28',
      time: '11:09',
      counterpartyName: 'NOME',
      counterpartyPhone: '840000000',
      reference: 'ABC1DEF23G4',
      multiple: false,
    })
    // O saldo não é confundido com um segundo valor.
    expect(sms.amounts.map((amount) => [amount.value, amount.role])).toEqual([
      [13000, 'main'],
      [13100, 'balance'],
    ])
  })

  it('a proposta: valor e conta certos, mas pergunta se foi entre contas tuas ou de outra pessoa', () => {
    const proposal = buildProposal(extractSms(MPESA_RECEIVED), context)
    expect(proposal.amount).toEqual({ value: 13000, source: 'template', certainty: 'certain' })
    expect(proposal.accountId.value).toBe('mpesa')
    expect(proposal.kind.value).toBeNull()
    expect(proposal.ambiguities).toEqual([{ kind: 'receivedFrom' }])
    expect(proposal.confidence).toBe('medium')
    const question = choiceQuestion({ kind: 'receivedFrom' }, proposal)
    expect(plainText(question?.text ?? [], formatMoney)).toMatch(
      /^Recebeste 130\sMT de NOME\. Foi entre duas contas tuas/,
    )
  })

  it('PM passa a 24 horas; 12 AM é meia-noite', () => {
    expect(extractSms(MPESA_RECEIVED.replace('11:09 AM', '11:09 PM')).time).toBe('23:09')
    expect(extractSms(MPESA_RECEIVED.replace('11:09 AM', '12:05 AM')).time).toBe('00:05')
    expect(extractSms(MPESA_RECEIVED.replace('11:09 AM', '12:05 PM')).time).toBe('12:05')
  })

  it('aguenta acentos e espaços a mais que alguns telemóveis mostram', () => {
    const variant = MPESA_RECEIVED.replace(' as ', ' às ')
      .replace('M-Pesa e de', 'M-Pesa é de')
      .replace('Recebeste', 'Recebeste ')
    expect(extractSms(variant).templateId).toBe('mpesa.received.v1')
  })

  it('valores com milhares', () => {
    const sms = extractSms(
      MPESA_RECEIVED.replace('130.00MT', '1,500.00MT').replace('131.00MT', '1,501.00MT'),
    )
    expect(sms.amounts[0]?.value).toBe(150000)
    expect(sms.amounts[1]?.value).toBe(150100)
  })
})

describe('e-Mola: Credelec (amostra real)', () => {
  it('reconhece o e-Mola pelo formato, mesmo sem a palavra "e-Mola"', () => {
    const sms = extractSms(EMOLA_CREDELEC)
    expect(sms).toMatchObject({
      provider: 'emola',
      templateId: 'emola.credelec.v1',
      operation: 'utility_electricity',
      direction: 'out',
      service: 'electricity',
      date: '2026-09-26',
      time: '09:47',
      counterpartyName: null,
      counterpartyPhone: null,
    })
    expect(sms.amounts.map((amount) => [amount.value, amount.role])).toEqual([
      [1000, 'main'],
      [50, 'balance'],
    ])
  })

  it('a referência inteira, com os pontos: duas compras no mesmo dia não são duplicados', () => {
    expect(extractSms(EMOLA_CREDELEC).reference).toBe('BP260926.0947.X00000')
    const other = EMOLA_CREDELEC.replace('BP260926.0947.X00000', 'BP260926.1512.Y11111')
    expect(extractSms(other).reference).toBe('BP260926.1512.Y11111')
  })

  it('o número do contador nunca é guardado na extracção', () => {
    expect(JSON.stringify(extractSms(EMOLA_CREDELEC)).includes('00000000000')).toBe(false)
  })

  it('a proposta: despesa de energia com confiança alta (template real, nada em dúvida)', () => {
    const proposal = buildProposal(extractSms(EMOLA_CREDELEC), context)
    expect(proposal.kind).toEqual({ value: 'expense', source: 'template', certainty: 'certain' })
    expect(proposal.accountId.value).toBe('emola')
    expect(proposal.categoryId.value).toBe('energia')
    expect(proposal.balance.value).toBe(50)
    expect(proposal.ambiguities).toEqual([])
    expect(proposal.confidence).toBe('high')
    expect(plainText(smsMessage(proposal, () => '', null, '2026-09-28').text, formatMoney)).toMatch(
      /^Parece que compraste energia no valor de 10\sMT\.$/,
    )
  })

  it('sem conta e-Mola: pergunta a conta e não passa de média', () => {
    const proposal = buildProposal(extractSms(EMOLA_CREDELEC), {
      ...context,
      accounts: [account('mpesa', 'mpesa')],
    })
    expect(proposal.ambiguities).toContainEqual({ kind: 'account' })
    expect(proposal.confidence).toBe('medium')
  })
})

describe('fora do formato: vale o parser genérico', () => {
  it('quase igual ao M-Pesa recebido, mas é outra operação: não usa o template', () => {
    const sent = MPESA_RECEIVED.replace('Recebeste', 'Transferiste').replace(
      ' de 2588',
      ' para 2588',
    )
    expect(extractSms(sent).templateId).toBeNull()
  })

  it('quase igual ao Credelec do e-Mola, mas outro serviço: não usa o template', () => {
    const water = EMOLA_CREDELEC.replace('Credelec', 'FIPAG')
    expect(extractSms(water).templateId).toBeNull()
  })

  it('um SMS cortado não usa o template e não chega a confiança alta', () => {
    const cut = EMOLA_CREDELEC.slice(0, 90)
    const sms = extractSms(cut)
    expect(sms.templateId).toBeNull()
    expect(buildProposal(sms, context).confidence).not.toBe('high')
  })

  it('melhorias genéricas tiradas das amostras: telefone colado ao 258, referência com pontos, saldo com o nome do operador', () => {
    const sms = extractSms(
      'M-Pesa: Recebeste 50.00MT de 258840000000 em 28/09/2026. ID da transacao: BP1.2.X00000. O teu novo saldo M-Pesa e de 60.00MT.',
    )
    expect(sms.templateId).toBeNull()
    expect(sms.counterpartyPhone).toBe('840000000')
    expect(sms.reference).toBe('BP1.2.X00000')
    expect(sms.amounts.map((amount) => amount.role)).toEqual(['main', 'balance'])
  })
})
