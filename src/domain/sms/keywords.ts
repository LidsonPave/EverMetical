import type { Direction, SmsOperation, SmsService } from './types'

/**
 * Etapas 7–8 do parser genérico: operação e serviço por palavras-chave (texto sem acentos).
 * Só termos que ajudam de facto a perceber o SMS; a lista cresce com as amostras reais.
 */

export const NON_FINANCIAL: readonly RegExp[] = [
  /codigo de (?:verificacao|confirmacao|acesso)/,
  /\botp\b/,
  /nao partilhe/,
  /\bpromocao\b|\bganha\b|\bbonus\b|\bparabens\b/,
]

const SERVICES: readonly { service: SmsService; patterns: readonly RegExp[] }[] = [
  {
    service: 'electricity',
    patterns: [/\bcredelec\b/, /\benergia\b/, /\belectricidade\b/, /\beletricidade\b/],
  },
  { service: 'water', patterns: [/\bagua\b/] },
  {
    service: 'data',
    patterns: [/\bpacote\b/, /\bdados\b/, /\binternet\b/, /\bmegas?\b/, /\b\d+ ?(?:gb|mb)\b/],
  },
  {
    service: 'airtime',
    patterns: [/\bcredito de\b|\bcompra de credito\b|\bcompraste credito\b/, /\brecarga\b/],
  },
  { service: 'health', patterns: [/\bfarmacia\b/, /\bhospital\b/, /\bclinica\b/] },
  {
    service: 'education',
    patterns: [/\bescola\b/, /\bpropina\b/, /\bcolegio\b/, /\buniversidade\b/],
  },
  {
    service: 'transport',
    patterns: [/\bchapa\b/, /\btxopela\b/, /\btaxi\b/, /\bcombustivel\b/, /\bpassagem\b/],
  },
  {
    service: 'food',
    patterns: [/\bsupermercado\b/, /\bmercearia\b/, /\brancho\b/, /\bpadaria\b/, /\bmercado\b/],
  },
]

export function detectService(folded: string): SmsService | null {
  // Dados antes de crédito: "pacote de dados" é internet, não crédito de chamadas.
  return (
    SERVICES.find(({ patterns }) => patterns.some((regex) => regex.test(folded)))?.service ?? null
  )
}

const RULES: readonly {
  operation: SmsOperation
  direction: Direction
  patterns: readonly RegExp[]
}[] = [
  {
    operation: 'withdrawal',
    direction: 'out',
    patterns: [/\blevantamento\b/, /\blevantaste\b/, /\blevantou\b/],
  },
  {
    operation: 'deposit',
    direction: 'in',
    patterns: [/\bdeposito\b/, /\bdepositaste\b/, /\bdepositado\b/],
  },
  {
    operation: 'own_transfer',
    direction: 'out',
    patterns: [
      /para (?:a )?(?:tua |sua )?conta bancaria/,
      /para (?:o )?(?:teu |seu )?banco\b/,
      /para (?:a )?(?:tua|sua) conta\b/,
    ],
  },
  {
    operation: 'received',
    direction: 'in',
    patterns: [
      /\breceb(?:este|eu|ido|ida|emos)\b/,
      /\bvalor creditado\b/,
      /\bfoi creditado\b/,
      /\btransferencia recebida\b/,
      /\bcredito(?:u)? na (?:tua|sua) conta\b/,
    ],
  },
  {
    operation: 'sent',
    direction: 'out',
    patterns: [
      /\benviaste\b/,
      /\benviou\b/,
      /\btransferiu\b/,
      /\benviado\b/,
      /\btransferiste\b/,
      /\benvio de\b/,
      /\btransferencia (?:de|para|enviada|efectuada|efetuada)\b/,
    ],
  },
  {
    operation: 'payment',
    direction: 'out',
    patterns: [
      /\bpagaste\b/,
      /\bpagamento\b/,
      /\bpago\b/,
      /\bcompra\b/,
      /\bcompraste\b/,
      /\bcomprou\b/,
      /\bdebito\b/,
      /\bdebitad[oa]\b/,
      /\bpagou\b/,
      /\bpaguei\b/,
    ],
  },
]

/** A operação genérica, antes de olhar para o serviço. */
export function detectOperation(folded: string): { operation: SmsOperation; direction: Direction } {
  for (const rule of RULES) {
    if (rule.patterns.some((regex) => regex.test(folded))) {
      return { operation: rule.operation, direction: rule.direction }
    }
  }
  return { operation: 'unknown', direction: 'unknown' }
}

/** Refina um pagamento com o serviço reconhecido (Credelec, água, crédito, dados, comerciante). */
export function refineWithService(
  operation: SmsOperation,
  service: SmsService | null,
): SmsOperation {
  if (operation !== 'payment' && operation !== 'unknown') return operation
  if (service === 'electricity') return 'utility_electricity'
  if (service === 'water') return 'utility_water'
  if (service === 'airtime') return 'airtime'
  if (service === 'data') return 'data'
  if (operation === 'payment' && service !== null) return 'merchant_payment'
  return operation
}
