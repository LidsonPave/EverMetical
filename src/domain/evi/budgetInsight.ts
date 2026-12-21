import { calculateBudgetMonth } from '../budget/calculateBudget'
import { monthOf } from '../dates'
import type { Ledger } from '../services/ledgerService'
import type { EviMessage } from './types'

/**
 * Uma dica concreta por vez, calculada apenas a partir dos saldos reais.
 * Não altera o orçamento, não transmite dados para uma IA e não prevê despesas futuras.
 * Envelopes destinados à poupança (metas até uma data) não são tratados como gastos.
 */
export function envelopeLimitTip(ledger: Ledger): EviMessage | null {
  const month = monthOf(ledger.snapshot.today)
  const budget = calculateBudgetMonth(ledger.snapshot, month)

  let chosen: {
    id: string
    name: string
    available: number
    percent: number
    severity: 'attention' | 'urgent'
  } | null = null

  for (const category of ledger.categories) {
    if (
      category.type !== 'expense' ||
      category.status !== 'active' ||
      category.isSystem ||
      category.targetType === 'by_date'
    )
      continue

    const summary = budget.categories.find((item) => item.categoryId === category.id)
    if (!summary) continue

    // Não confundir dinheiro reservado com despesas efectivas. Reembolsos já são
    // contemplados pela actividade líquida calculada pelo domínio financeiro.
    const reserved = summary.carryover + summary.assigned
    const spent = Math.max(-summary.activity, 0)
    if (reserved <= 0 || spent <= 0 || summary.available <= 0) continue
    if (spent * 100 < reserved * 80) continue

    const percent = Math.min(99, Math.floor((spent * 100) / reserved))
    const severity = spent * 100 >= reserved * 95 ? 'urgent' : 'attention'

    // Escolher o envelope mais próximo do limite, nunca encher o ecrã de dicas.
    if (!chosen || percent > chosen.percent) {
      chosen = {
        id: category.id,
        name: category.name,
        available: summary.available,
        percent,
        severity,
      }
    }
  }

  if (!chosen) return null
  return {
    id: 'tip.envelopeLimit',
    kind: 'tip',
    tone: 'attention',
    title: [`${chosen.name} está perto do limite`],
    text: [
      `Já usaste ${chosen.percent}% do dinheiro reservado para ${chosen.name}. Restam `,
      { money: chosen.available },
      '. Podes rever os teus próximos gastos.',
    ],
    actions: [{ label: 'Ver envelopes', intent: { type: 'navigate', to: '/orcamentos' } }],
    repeat: 'untilChange',
    // Fechar a dica evita que ela reapareça em cada despesa. Volta apenas
    // quando atingir o nível seguinte (95%) ou outro envelope precisar de atenção.
    changeKey: `${month}:${chosen.id}:${chosen.severity}`,
  }
}
