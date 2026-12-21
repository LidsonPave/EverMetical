import type { Category } from '../../domain/models/category'
import type { CategoryMonthSummary } from '../../domain/budget/calculateBudget'
import { targetProgress } from '../../domain/budget/categoryState'
import { formatMonthLabel } from '../../domain/dates'
import { formatMoney } from '../../domain/money'
import { getEnvelopeIcon } from './envelopeIcons'
import { goalStage } from './goalStage'

/** Apresentação visual; os valores continuam a vir do orçamento, sem alterar dinheiro. */
export function GoalCircle({
  category,
  summary,
  expanded,
  onToggle,
}: {
  category: Category
  summary: CategoryMonthSummary
  expanded: boolean
  onToggle: () => void
}) {
  const goal = targetProgress(category, summary)
  if (!goal) return null

  const stage = goalStage(category, summary)
  // Uma meta já realizada continua no histórico, mesmo após registar a compra.
  const percentage =
    stage === 'realized' ? 100 : Math.max(0, Math.min(100, Math.round(goal.ratio * 100)))
  const remaining = Math.max(0, goal.goal - goal.saved)
  const radius = 35
  const circumference = 2 * Math.PI * radius
  const Icon = getEnvelopeIcon(category.icon, category.name, true)
  const deadline =
    category.targetType === 'by_date' && category.targetMonth
      ? `Até ${formatMonthLabel(category.targetMonth)}`
      : 'Meta mensal'

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-label={
        stage === 'realized'
          ? `${category.name}, objectivo realizado`
          : `${category.name}, ${percentage}% da meta, ${formatMoney(remaining)} em falta`
      }
      className="w-full rounded-2xl border border-border bg-surface p-3 text-left shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex min-w-0 items-start gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon size={19} aria-hidden="true" />
            </span>
            <span className="min-w-0 break-words text-sm font-bold leading-5 text-text">
              {category.name}
            </span>
          </span>
          <span className="text-caption text-muted">{deadline}</span>
          <span className="text-caption text-muted">
            {stage === 'realized' ? (
              <>
                Objectivo:{' '}
                <span className="font-semibold text-primary">{formatMoney(goal.goal)}</span>
              </>
            ) : (
              <>
                <span className="font-semibold text-primary">{formatMoney(goal.saved)}</span> de{' '}
                {formatMoney(goal.goal)}
              </>
            )}
          </span>
        </span>
        <span
          className="relative flex size-20 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 88 88"
            className="absolute inset-0 h-full w-full -rotate-90"
            fill="none"
          >
            <circle
              cx="44"
              cy="44"
              r={radius}
              stroke="currentColor"
              strokeWidth="7"
              className="text-border"
            />
            <circle
              cx="44"
              cy="44"
              r={radius}
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - percentage / 100)}
              className="text-primary"
            />
          </svg>
          <span className="relative text-lg font-bold tabular-nums text-text">{percentage}%</span>
        </span>
      </span>
      <span
        role="progressbar"
        aria-label={`Progresso da meta ${category.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        className="mt-3 block h-2 w-full overflow-hidden rounded-full bg-border"
      >
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${percentage}%` }}
        />
      </span>
      <span className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-caption">
        <span className="font-semibold text-primary">
          {stage === 'realized'
            ? 'Objectivo realizado'
            : goal.complete
              ? stage === 'monthly'
                ? 'Meta mensal cumprida!'
                : 'Meta atingida!'
              : `Faltam ${formatMoney(remaining)}`}
        </span>
        <span className="font-medium text-muted">
          {expanded
            ? 'Fechar detalhes'
            : stage === 'pending'
              ? 'Tocar para reservar'
              : 'Ver detalhes'}
        </span>
      </span>
    </button>
  )
}
