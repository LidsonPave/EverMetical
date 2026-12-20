import { formatMoney } from '../../domain/money'
import type { ChallengeSummary as Summary } from '../../domain/savings/savingsSummary'
import { ProgressBar } from './ProgressBar'

/** Resumo numa só cartão: o poupado em destaque, a barra de progresso e o resto numa linha. */
export function ChallengeSummary({ summary }: { summary: Summary }) {
  return (
    <section
      aria-label="Resumo"
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-caption text-muted">Poupado</p>
          <p className="text-2xl font-bold tabular-nums">{formatMoney(summary.saved)}</p>
        </div>
        <p className="pb-0.5 text-right text-sm text-muted">
          de {formatMoney(summary.target)} ·{' '}
          <span className="font-bold text-text">{summary.percent}%</span>
        </p>
      </div>
      <ProgressBar percent={summary.percent} label="Progresso do desafio" />
      <p className="text-sm text-muted">
        Falta {formatMoney(summary.remaining)} · {summary.paidCount}{' '}
        {summary.paidCount === 1 ? 'pago' : 'pagos'} · {summary.pendingCount}{' '}
        {summary.pendingCount === 1 ? 'pendente' : 'pendentes'}
      </p>
      {summary.unallocated > 0 ? (
        <p className="text-sm text-warning">
          Ainda faltam {formatMoney(summary.unallocated)} da meta por distribuir em quadrados.
          Acrescenta quadrados em “Gerir”.
        </p>
      ) : null}
    </section>
  )
}
