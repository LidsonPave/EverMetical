import { Info } from 'lucide-react'
import { Chip } from '../../components/ui/Chip'
import { parseMoneyInput } from '../../domain/money'
import type { ChallengeMode } from '../../domain/models/savings'
import { CustomCellsEditor } from './CustomCellsEditor'
import { describePlan, MODE_LABELS, readPlan, type PlanDraft } from './plan'

interface PlanFieldsProps {
  idPrefix: string
  draft: PlanDraft
  onChange: (draft: PlanDraft) => void
}

/** Meta, tipo de desafio e valores dos quadrados, com a pré-visualização do que vai acontecer. */
export function PlanFields({ idPrefix, draft, onChange }: PlanFieldsProps) {
  const result = readPlan(draft)
  const target = draft.targetText.trim() === '' ? null : parseMoneyInput(draft.targetText)

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-meta`} className="text-sm font-semibold">
          Meta
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
          <input
            id={`${idPrefix}-meta`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={draft.targetText}
            onChange={(event) => onChange({ ...draft, targetText: event.target.value })}
            className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
          />
          <span className="font-semibold text-muted">MT</span>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Tipo de desafio</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(MODE_LABELS) as ChallengeMode[]).map((mode) => (
            <Chip
              key={mode}
              selected={draft.mode === mode}
              onClick={() => onChange({ ...draft, mode })}
            >
              {MODE_LABELS[mode].chip}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted">{MODE_LABELS[draft.mode].help}</p>
      </fieldset>

      {draft.mode === 'fixed' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${idPrefix}-fixo`} className="text-sm font-semibold">
            Valor de cada quadrado
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
            <input
              id={`${idPrefix}-fixo`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={draft.fixedText}
              onChange={(event) => onChange({ ...draft, fixedText: event.target.value })}
              className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
            />
            <span className="font-semibold text-muted">MT</span>
          </div>
        </div>
      ) : null}

      {draft.mode === 'custom' ? (
        <CustomCellsEditor
          rows={draft.rows}
          target={target}
          onChange={(rows) => onChange({ ...draft, rows })}
        />
      ) : null}

      {result.ok && draft.mode !== 'custom' ? (
        <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm" aria-live="polite">
          <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
          <span>{describePlan(draft, result.amounts)}</span>
        </p>
      ) : null}
      {!result.ok && result.message && draft.mode !== 'custom' ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {result.message}
        </p>
      ) : null}
    </>
  )
}
