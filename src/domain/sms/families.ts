import type { ProviderId } from './types'

/**
 * Famílias de SMS (D63): a **estrutura** de cada operador, tirada das amostras reais (D62) —
 * cabeçalho, referência, data e saldo — com a frase do meio livre. Serve para os tipos de SMS de
 * que ainda não há amostra: o operador e a referência ficam certos, a frase do meio é lida pelas
 * palavras-chave do parser genérico e a confiança nunca passa de média.
 *
 * Grupos: ref (obrigatório), body (a frase do meio, obrigatório).
 */
export interface SmsFamily {
  id: string
  provider: Exclude<ProviderId, 'unknown'>
  pattern: RegExp
}

/**
 * M-Pesa: "Confirmado XXXXXXXXXXX. <frase> … O teu novo saldo M-Pesa e de 131.00MT. Em caso de
 * duvida, liga 100. M-Pesa e facil!" — a frase termina antes do saldo ou do rodapé.
 */
export const MPESA_FAMILY: SmsFamily = {
  id: 'mpesa.confirmado',
  provider: 'mpesa',
  pattern:
    /^Confirmad[oa] (?<ref>[A-Z0-9]{6,20})\.? (?<body>.+?)(?:\.? O teu novo saldo M-Pesa\b.*|\.? Em caso de d[uú]vida\b.*|\.?)$/i,
}

/**
 * e-Mola: "ID da transacao: BP260926.0947.XXXXXX. <frase> … Saldo: 0.50 MT. Obrigado!"
 */
export const EMOLA_FAMILY: SmsFamily = {
  id: 'emola.id-transacao',
  provider: 'emola',
  pattern:
    /^ID da transa[cç][aã]o: (?<ref>[A-Z0-9][A-Z0-9.]{4,30}?)\.? (?<body>.+?)(?:\.? Obrigad[oa]!?)?$/i,
}

export const FAMILIES: readonly SmsFamily[] = [MPESA_FAMILY, EMOLA_FAMILY]

export function detectFamily(
  text: string,
): { family: SmsFamily; ref: string; body: string } | null {
  for (const family of FAMILIES) {
    const groups = family.pattern.exec(text)?.groups
    if (groups?.ref && groups.body) return { family, ref: groups.ref, body: groups.body }
  }
  return null
}
