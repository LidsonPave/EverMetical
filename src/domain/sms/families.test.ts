// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import { extractSms } from './extract'
import { buildProposal, type ProposalContext } from './proposal'

/**
 * Famílias (D63): a ESTRUTURA vem das amostras reais (cabeçalho, referência, data, saldo,
 * rodapé); a frase do meio destes textos é [hipotética] — serve só para provar que é lida pelas
 * palavras-chave e que a confiança não passa de média. Não representa um formato confirmado.
 */
const mpesa = (body: string) =>
  `Confirmado ABC1DEF23G4. ${body} aos 28/9/26 as 3:15 PM. O teu novo saldo M-Pesa e de 50.00MT. Em caso de duvida, liga 100. M-Pesa e facil!`
const emola = (body: string) =>
  `ID da transacao: BP260926.0947.X00000. ${body} as 09:47:48 26/09/2026. Saldo: 12.50 MT. Obrigado!`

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
  categories: [category('energia', 'Energia/Água'), category('comunicacao', 'Comunicação')],
  transactions: [],
  transfers: [],
}

describe('família M-Pesa "Confirmado …" [estrutura real, frase hipotética]', () => {
  it('envio: operador, referência, saldo, nome e hora certos; a operação vem das palavras', () => {
    const sms = extractSms(mpesa('Transferiste 200.00MT para 258840000000 - NOME'))
    expect(sms).toMatchObject({
      provider: 'mpesa',
      templateId: null,
      familyId: 'mpesa.confirmado',
      operation: 'sent',
      direction: 'out',
      reference: 'ABC1DEF23G4',
      counterpartyName: 'NOME',
      counterpartyPhone: '840000000',
      date: '2026-09-28',
      time: '15:15',
    })
    expect(sms.amounts.map((amount) => [amount.value, amount.role])).toEqual([
      [20000, 'main'],
      [5000, 'balance'],
    ])
    const proposal = buildProposal(sms, context)
    expect(proposal.accountId.value).toBe('mpesa')
    expect(proposal.ambiguities).toContainEqual({ kind: 'sentTo' })
    expect(proposal.confidence).toBe('medium')
  })

  it('levantamento: transferência para o dinheiro vivo, nunca alta', () => {
    const sms = extractSms(mpesa('Levantaste 1000.00MT no agente NOME'))
    expect(sms.operation).toBe('withdrawal')
    const proposal = buildProposal(sms, context)
    expect(proposal.kind.value).toBe('transfer')
    expect(proposal.toAccountId.value).toBe('carteira')
    expect(proposal.confidence).toBe('medium')
  })

  it('Credelec e crédito pelo M-Pesa: despesa com a categoria certa, mas média', () => {
    const energy = buildProposal(extractSms(mpesa('Compraste Credelec de 100.00MT')), context)
    expect(energy.kind.value).toBe('expense')
    expect(energy.categoryId.value).toBe('energia')
    expect(energy.confidence).toBe('medium')
    const airtime = extractSms(mpesa('Compraste credito de 50.00MT para 840000000'))
    expect(airtime.operation).toBe('airtime')
  })

  it('o rodapé ("liga 100", "M-Pesa e facil") não conta para a operação nem para o valor', () => {
    const sms = extractSms(mpesa('Recebeste 130.00MT de 258840000000 - NOME'))
    expect(sms.operation).toBe('received')
    expect(sms.amounts.filter((amount) => amount.role === 'main')).toHaveLength(1)
  })

  it('se o texto nomeia outro operador, a estrutura do M-Pesa não manda', () => {
    const sms = extractSms('Confirmado ABC1DEF23G4. mKesh: Recebeste 100.00MT de NOME.')
    expect(sms.provider).toBe('mkesh')
    expect(sms.familyId).toBeNull()
  })
})

describe('família e-Mola "ID da transacao: …" [estrutura real, frase hipotética]', () => {
  it('reconhece o e-Mola, a referência inteira e o saldo; a operação vem das palavras', () => {
    const sms = extractSms(emola('Recebeu 500 MT de 860000000 - NOME'))
    expect(sms).toMatchObject({
      provider: 'emola',
      familyId: 'emola.id-transacao',
      operation: 'received',
      reference: 'BP260926.0947.X00000',
      counterpartyName: 'NOME',
      date: '2026-09-26',
      time: '09:47',
    })
    expect(sms.amounts.map((amount) => [amount.value, amount.role])).toEqual([
      [50000, 'main'],
      [1250, 'balance'],
    ])
    expect(buildProposal(sms, context).confidence).toBe('medium')
  })

  it('pagamento de outro serviço e transferência (3.ª pessoa: "Efetuou", "Transferiu")', () => {
    expect(extractSms(emola('Efetuou o pagamento de dados com um valor de 20 MT')).operation).toBe(
      'data',
    )
    expect(extractSms(emola('Transferiu 300 MT para 870000000 - NOME')).operation).toBe('sent')
  })
})

describe('as amostras reais continuam no template exacto', () => {
  it('M-Pesa recebido e e-Mola Credelec: template, não família', () => {
    const received = extractSms(
      'Confirmado ABC1DEF23G4. Recebeste 130.00MT de 258840000000 - NOME aos 28/9/26 as 11:09 AM. O teu novo saldo M-Pesa e de 131.00MT. Em caso de duvida, liga 100. M-Pesa e facil!',
    )
    expect(received).toMatchObject({ templateId: 'mpesa.received.v1', familyId: null })
    const credelec = extractSms(
      'ID da transacao: BP260926.0947.X00000. Efetuou o pagamento Credelec com um valor de 10 MT para o contador 00000000000 as 09:47:48 26/09/2026. Saldo: 0.50 MT. Obrigado!',
    )
    expect(credelec).toMatchObject({ templateId: 'emola.credelec.v1', familyId: null })
  })
})

describe('genérico: hora com AM/PM', () => {
  it('"3:15 PM" → 15:15', () => {
    expect(extractSms('M-Pesa: Pagaste 20MT a NOME em 28/09/2026 as 3:15 PM.').time).toBe('15:15')
  })
})
