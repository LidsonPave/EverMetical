import type { Direction, SmsOperation, SmsService } from './types'

/**
 * Templates de operadores (SMS §13, Fase 4). **Cada template vem de um SMS real** enviado pelo
 * utilizador; os testes usam a mesma estrutura com os dados pessoais trocados (nome, telefone,
 * referência, contador). Nada aqui é inventado: um formato novo só entra com uma amostra real.
 *
 * Tolerância mínima e explícita: maiúsculas/minúsculas, acentos que alguns telemóveis mostram
 * ("é", "às", "transação") e espaços. Tudo o resto tem de bater certo; se não bater, o parser
 * genérico faz o trabalho, com confiança limitada.
 */
export interface SmsTemplate {
  id: string
  operation: SmsOperation
  direction: Direction
  service?: SmsService
  /**
   * Grupos nomeados: amount (obrigatório), fee, balance, ref, name, phone, date (d/m/a), time,
   * ampm. Outros grupos (ex.: o número do contador) são reconhecidos mas nunca usados nem guardados.
   */
  pattern: RegExp
}

const AMOUNT = String.raw`\d[\d.,]*`

/**
 * M-Pesa, dinheiro recebido (amostra real de 2026-09-28):
 * "Confirmado XXXXXXXXXXX. Recebeste 130.00MT de 2588XXXXXXXX - NOME aos 28/9/26 as 11:09 AM.
 *  O teu novo saldo M-Pesa e de 131.00MT. Em caso de duvida, liga 100. M-Pesa e facil!"
 */
export const MPESA_RECEIVED: SmsTemplate = {
  id: 'mpesa.received.v1',
  operation: 'received',
  direction: 'in',
  pattern: new RegExp(
    String.raw`^Confirmad[oa] (?<ref>[A-Z0-9]{6,20})\.? Recebeste (?<amount>${AMOUNT}) ?MT de (?<phone>\+?\d{9,12}) ?- ?(?<name>[^.\d]{1,60}?) aos (?<date>\d{1,2}/\d{1,2}/\d{2,4}) [aà]s (?<time>\d{1,2}:\d{2}) ?(?<ampm>[AP]M)?\.? O teu novo saldo M-Pesa [eé] de (?<balance>${AMOUNT}) ?MT\b`,
    'i',
  ),
}

/**
 * e-Mola, compra de Credelec (amostra real de 2026-09-26). O SMS não diz "e-Mola": o operador
 * reconhece-se por este formato.
 * "ID da transacao: BP260926.0947.XXXXXX. Efetuou o pagamento Credelec com um valor de 10 MT para
 *  o contador XXXXXXXXXXX as 09:47:48 26/09/2026. Saldo: 0.50 MT. Obrigado!"
 */
export const EMOLA_CREDELEC: SmsTemplate = {
  id: 'emola.credelec.v1',
  operation: 'utility_electricity',
  direction: 'out',
  service: 'electricity',
  pattern: new RegExp(
    String.raw`^ID da transa[cç][aã]o: (?<ref>[A-Z0-9][A-Z0-9.]{4,30}?)\.? Efetuou o pagamento Credelec com um valor de (?<amount>${AMOUNT}) ?MT para o contador (?<meter>\d{6,20}) [aà]s (?<time>\d{1,2}:\d{2})(?::\d{2})? (?<date>\d{1,2}/\d{1,2}/\d{2,4})\.? Saldo: (?<balance>${AMOUNT}) ?MT\b`,
    'i',
  ),
}
