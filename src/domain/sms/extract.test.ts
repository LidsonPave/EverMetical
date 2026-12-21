// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseSmsAmount } from './amounts'
import { extractSms } from './extract'
import { maskPhone } from './parties'

/**
 * Textos [sintético] (EVI_SMS_TEST_CASES.md): testam o parser GENÉRICO por palavras-chave.
 * Não representam o formato real de nenhum operador.
 */

describe('valores (SMS §9)', () => {
  it('separadores de milhar e decimal', () => {
    expect(parseSmsAmount('500')).toEqual({ value: 50000, ambiguous: false })
    expect(parseSmsAmount('500,00')).toEqual({ value: 50000, ambiguous: false })
    expect(parseSmsAmount('1.500,00')).toEqual({ value: 150000, ambiguous: false })
    expect(parseSmsAmount('1,500.00')).toEqual({ value: 150000, ambiguous: false })
    expect(parseSmsAmount('1 500')).toEqual({ value: 150000, ambiguous: false })
    expect(parseSmsAmount('1.500')).toEqual({ value: 150000, ambiguous: false })
    expect(parseSmsAmount('150.50')).toEqual({ value: 15050, ambiguous: false })
    expect(parseSmsAmount('1.5')).toEqual({ value: 150, ambiguous: true })
  })

  it('só com moeda; papéis de taxa e saldo', () => {
    const sms = extractSms('Pagaste 500,00MT. Taxa: 10,00MT. Saldo 2.300,00MT. Pacote 1GB.')
    expect(sms.amounts.map((amount) => [amount.value, amount.role])).toEqual([
      [50000, 'main'],
      [1000, 'fee'],
      [230000, 'balance'],
    ])
  })
})

describe('parser genérico — casos C1–C16 [sintético]', () => {
  it('C1 dinheiro recebido', () => {
    const sms = extractSms(
      'M-Pesa: Recebeste 2.000,00MT de NOME 84XXXXXXX em 27/09/2026. Ref REF123ABC.',
    )
    expect(sms).toMatchObject({
      provider: 'mpesa',
      templateId: null,
      operation: 'received',
      direction: 'in',
      date: '2026-09-27',
      counterpartyName: 'NOME',
      reference: 'REF123ABC',
    })
    expect(sms.amounts[0]?.value).toBe(200000)
  })

  it('C2 pagamento', () => {
    const sms = extractSms('M-Pesa: Pagaste 500,00MT a NOME em 27/09/2026. Ref REF124ABC.')
    expect(sms).toMatchObject({ operation: 'payment', direction: 'out', counterpartyName: 'NOME' })
  })

  it('C3 transferência para conta bancária própria', () => {
    const sms = extractSms(
      'M-Pesa: Transferiste 1.000,00MT para conta bancaria BCI. Ref REF125ABC.',
    )
    expect(sms).toMatchObject({ operation: 'own_transfer', direction: 'out' })
  })

  it('C4 envio a outra pessoa', () => {
    const sms = extractSms('e-Mola: Enviaste 300,00MT para NOME 86XXXXXXX. Ref REF126ABC.')
    expect(sms).toMatchObject({ provider: 'emola', operation: 'sent', direction: 'out' })
  })

  it('C5 levantamento com taxa', () => {
    const sms = extractSms(
      'M-Pesa: Levantamento de 1.500,00MT no agente NOME. Taxa 30,00MT. Ref REF127ABC.',
    )
    expect(sms.operation).toBe('withdrawal')
    expect(sms.amounts.map((amount) => [amount.value, amount.role])).toEqual([
      [150000, 'main'],
      [3000, 'fee'],
    ])
  })

  it('C6 Credelec · C7 água · C8 crédito · C9 dados', () => {
    expect(extractSms('M-Pesa: Compra de Credelec 500,00MT. Ref REF128ABC.').operation).toBe(
      'utility_electricity',
    )
    expect(extractSms('M-Pesa: Pagamento de agua 300,00MT. Ref REF129ABC.').operation).toBe(
      'utility_water',
    )
    expect(
      extractSms('M-Pesa: Compraste credito de 100,00MT para 84XXXXXXX. Ref REF130ABC.').operation,
    ).toBe('airtime')
    const data = extractSms('e-Mola: Pacote de dados 1GB 200,00MT activado. Ref REF131ABC.')
    expect(data.operation).toBe('data')
    expect(data.direction).toBe('out')
    expect(data.amounts.map((amount) => amount.value)).toEqual([20000])
  })

  it('C10 comerciante', () => {
    const sms = extractSms('M-Pesa: Pagaste 750,00MT a FARMACIA X. Ref REF132ABC.')
    expect(sms).toMatchObject({
      operation: 'merchant_payment',
      service: 'health',
      counterpartyName: 'FARMACIA X',
    })
  })

  it('C11 incompleto · C12 não financeiro', () => {
    expect(extractSms('Transacao confirmada. 450,00MT.')).toMatchObject({
      operation: 'unknown',
      direction: 'unknown',
    })
    expect(extractSms('O teu codigo de verificacao e 123456.')).toMatchObject({
      operation: 'non_financial',
      amounts: [],
    })
  })

  it('C14 data ausente', () => {
    expect(extractSms('M-Pesa: Pagaste 200,00MT a NOME.').date).toBeNull()
  })

  it('telefones mascarados; nunca inventa referência', () => {
    expect(maskPhone('841234512')).toBe('84•••••12')
    expect(extractSms('Pagaste 200MT a NOME.').reference).toBeNull()
  })
})

describe('leitura genérica reforçada (mensagens sintéticas)', () => {
  it('identifica pagamento de padaria e não confunde o saldo com o valor', () => {
    const sms = extractSms('M-Pesa: Pagou 80,00 MT na padaria. Saldo 1.500,00 MT. Ref REF998ABB.')
    expect(sms.operation).toBe('merchant_payment')
    expect(sms.service).toBe('food')
    expect(sms.amounts.map((a) => [a.value, a.role])).toEqual([
      [8000, 'main'],
      [150000, 'balance'],
    ])
  })
  it('identifica entrada creditada mas deixa ao utilizador decidir se é receita ou transferência', () => {
    const sms = extractSms('Banco: Valor creditado 1.250,00 MZN em 21/10/2026. Ref ABC123456.')
    expect(sms.operation).toBe('received')
    expect(sms.direction).toBe('in')
    expect(sms.amounts[0]?.value).toBe(125000)
  })
})
