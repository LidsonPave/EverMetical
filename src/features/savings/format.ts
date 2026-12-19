import { formatMoney, type Centavos } from '../../domain/money'

/** Valor curto para o quadrado da grelha: "1 250" em vez de "1 250 MT". */
export function formatCellAmount(value: Centavos): string {
  return formatMoney(value).replace(/\u00a0MT$/, '')
}

export const INPUT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'
