import type { EviMessage, EviText } from '../evi/types'
import { formatDayLabel, type LocalDate } from '../dates'
import { INTENT_LABEL } from './proposal'
import type { Centavos } from '../money'
import type { Ambiguity, SmsProposal } from './types'

/**
 * Evi Presenter para o Colar SMS (EVI §6): transforma a proposta estruturada na voz da Evi.
 * O parser não escreve frases; só este ficheiro fala com a pessoa.
 */

/** "hoje", "ontem" ou "em 27 de Setembro". */
function when(date: LocalDate, today: LocalDate): string {
  const label = formatDayLabel(date, today)
  return label === 'Hoje' || label === 'Ontem' ? label.toLowerCase() : `em ${label}`
}

function money(proposal: SmsProposal): EviText {
  return proposal.amount.value === null ? ['um valor'] : [{ money: proposal.amount.value }]
}

/** A primeira frase da Evi depois de ler o SMS (SMS §11). */
export function smsMessage(
  proposal: SmsProposal,
  accountName: (id: string | null) => string,
  duplicateOf: LocalDate | null,
  today: LocalDate,
): EviMessage {
  const base = {
    id: 'sms.result',
    kind: 'feedback' as const,
    repeat: 'always' as const,
    actions: [],
  }
  if (duplicateOf) {
    return {
      ...base,
      tone: 'attention',
      text: [`Já registaste este movimento ${when(duplicateOf, today)}. Não o registo outra vez.`],
    }
  }
  const { extraction, confidence } = proposal
  if (extraction.operation === 'non_financial') {
    return { ...base, tone: 'neutral', text: ['Este SMS não é um movimento de dinheiro.'] }
  }
  if (confidence === 'none') {
    return {
      ...base,
      tone: 'neutral',
      text: ['Ainda não consigo reconhecer este SMS. Podes registá-lo manualmente.'],
    }
  }
  if (confidence === 'low') {
    return {
      ...base,
      tone: 'attention',
      text: [
        'Consegui identificar algumas informações, mas não tenho certeza do que aconteceu. Vamos conferir?',
      ],
    }
  }
  const value = money(proposal)
  const who = extraction.counterpartyName ? ` a ${extraction.counterpartyName}` : ''
  const from = accountName(proposal.accountId.value)
  const to = accountName(proposal.toAccountId.value)
  let text: EviText
  switch (extraction.operation) {
    case 'utility_electricity':
      text = ['Parece que compraste energia no valor de ', ...value, '.']
      break
    case 'utility_water':
      text = ['Parece que pagaste água: ', ...value, '.']
      break
    case 'airtime':
      text = ['Parece que compraste crédito de ', ...value, '.']
      break
    case 'data':
      text = ['Parece que compraste dados de internet: ', ...value, '.']
      break
    case 'merchant_payment':
    case 'payment':
      text = ['Parece ser um pagamento de ', ...value, `${who}.`]
      break
    case 'received':
      text = extraction.counterpartyName
        ? ['Recebeste ', ...value, ` de ${extraction.counterpartyName}.`]
        : ['Encontrei uma entrada de ', ...value, '.']
      break
    case 'sent':
      text = [
        'Encontrei um envio de ',
        ...value,
        extraction.counterpartyName ? ` para ${extraction.counterpartyName}.` : '.',
      ]
      break
    case 'own_transfer':
      text = [
        'Parece que passaste ',
        ...value,
        from && to ? ` de ${from} para ${to}` : ' entre contas tuas',
        '. É uma transferência: não é receita nem despesa.',
      ]
      break
    case 'withdrawal':
      text = [
        'Levantaste ',
        ...value,
        `: o dinheiro passou ${from ? `de ${from} ` : ''}para ${to || 'o dinheiro vivo'}.`,
      ]
      break
    case 'deposit':
      text = ['Encontrei um depósito de ', ...value, '.']
      break
    default:
      text = ['Encontrei ', ...value, '.']
  }
  return { ...base, tone: 'neutral', text, emoji: '📩' }
}

export interface ChoiceQuestion {
  text: EviText
  options: readonly { id: 'expense' | 'income' | 'transfer' | 'loan'; label: string }[]
}

/** Perguntas de escolha (tipo de movimento) — P3: nunca classificar em silêncio. */
export function choiceQuestion(ambiguity: Ambiguity, proposal: SmsProposal): ChoiceQuestion | null {
  const value = money(proposal)
  switch (ambiguity.kind) {
    case 'receivedFrom':
      return {
        text: [
          ...(proposal.extraction.counterpartyName
            ? ['Recebeste ', ...value, ` de ${proposal.extraction.counterpartyName}`]
            : ['Encontrei uma entrada de ', ...value]),
          '. Foi entre duas contas tuas ou recebeste dinheiro de outra pessoa?',
        ],
        options: [
          { id: 'transfer', label: 'Entre as minhas contas' },
          { id: 'income', label: 'Recebi dinheiro' },
          { id: 'loan', label: 'Foi um empréstimo' },
        ],
      }
    case 'sentTo':
      return {
        text: ['Enviaste ', ...value, '. Foi um gasto ou dinheiro para uma conta tua?'],
        options: [
          { id: 'expense', label: 'Foi um gasto' },
          { id: 'transfer', label: 'Para uma conta minha' },
          { id: 'loan', label: 'Emprestei' },
        ],
      }
    case 'depositBy':
      return {
        text: [
          'Depósito de ',
          ...value,
          '. Foste tu que depositaste o teu dinheiro, ou foi outra pessoa?',
        ],
        options: [
          { id: 'transfer', label: 'Fui eu' },
          { id: 'income', label: 'Outra pessoa' },
        ],
      }
    default:
      return null
  }
}

/** Texto de ajuda da Evi junto de um campo que falta ou é incerto. */
export function fieldHint(ambiguity: Ambiguity): string | null {
  switch (ambiguity.kind) {
    case 'account':
      return 'Em que conta foi?'
    case 'toAccount':
      return 'Para que conta foi o dinheiro?'
    case 'category':
      return ambiguity.missingIntent
        ? `Não tens a categoria ${INTENT_LABEL[ambiguity.missingIntent]}. Escolhe outra ou cria-a nos Orçamentos.`
        : 'Em que categoria foi este gasto?'
    case 'origin':
      return 'De onde veio este dinheiro?'
    case 'date':
      return ambiguity.reason === 'missing'
        ? 'O SMS não traz a data: pus hoje. Confirma.'
        : ambiguity.reason === 'future'
          ? 'A data do SMS está no futuro. Confirma se está certa.'
          : 'Este SMS é antigo. Confirma a data.'
    case 'amount':
      return 'Não tenho certeza do valor. Confirma.'
    default:
      return null
  }
}

/** DS4: o saldo do SMS não bate com a app, depois de gravar o movimento. */
export function balanceQuestion(check: {
  accountName: string
  appBalance: Centavos
  smsBalance: Centavos
}): EviText {
  return [
    'Registado. O SMS diz que ficaste com ',
    { money: check.smsBalance },
    ` em ${check.accountName}, mas na app tens `,
    { money: check.appBalance },
    '. Queres corrigir o saldo?',
  ]
}
