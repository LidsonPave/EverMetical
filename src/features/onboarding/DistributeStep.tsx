import { Button } from '../../components/ui/Button'
import { formatMoney, parseMoneyInput, type Centavos } from '../../domain/money'
import { StepLayout } from './StepLayout'

interface DistributeStepProps {
  total: Centavos
  categories: readonly string[]
  amounts: Readonly<Record<string, string>>
  saving: boolean
  error: string | null
  onChange: (category: string, value: string) => void
  onBack: () => void
  onFinish: () => void
}

/** Primeira distribuição: dar uma missão ao dinheiro até o Por distribuir chegar a 0 (D22). */
export function DistributeStep({
  total,
  categories,
  amounts,
  saving,
  error,
  onChange,
  onBack,
  onFinish,
}: DistributeStepProps) {
  let assigned = 0
  let invalid = false
  for (const category of categories) {
    const text = amounts[category] ?? ''
    if (text.trim() === '') continue
    const value = parseMoneyInput(text)
    if (value === null) invalid = true
    else assigned += value
  }
  const readyToAssign = total - assigned
  const overAssigned = readyToAssign < 0
  const progress = total > 0 ? Math.min(assigned / total, 1) : 0

  return (
    <StepLayout
      label="Passo 4 de 4"
      progress={1}
      title="Dá uma missão ao teu dinheiro"
      description="Diz quanto vai para cada categoria até o Por distribuir chegar a 0."
      onBack={onBack}
      footer={
        <>
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          <Button onClick={onFinish} disabled={invalid || overAssigned || saving}>
            {saving ? 'A guardar…' : 'Concluir'}
          </Button>
          {readyToAssign > 0 && !invalid ? (
            <p className="text-center text-sm text-muted">
              Podes concluir e distribuir o resto depois.
            </p>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-2.5 rounded-2xl bg-brand-petrol p-4.5 text-on-petrol">
        <span className="text-sm font-medium text-on-petrol/80">Por distribuir</span>
        <span className="text-4xl font-bold tracking-tight text-highlight" aria-live="polite">
          {formatMoney(readyToAssign)}
        </span>
        <div className="h-2 rounded-full bg-on-petrol/20" aria-hidden="true">
          <div
            className="h-2 rounded-full bg-highlight"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <span className="text-sm text-on-petrol/90">
          {formatMoney(Math.min(assigned, total))} de {formatMoney(total)} já têm missão
        </span>
      </div>

      {overAssigned ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Distribuíste mais do que tens. Tira {formatMoney(-readyToAssign)} de alguma categoria.
        </p>
      ) : null}
      {invalid ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Escreve só números, por exemplo 1 500 ou 150,50.
        </p>
      ) : null}

      {categories.map((category, index) => (
        <div
          key={category}
          className="flex items-center gap-3 rounded-2xl border border-border bg-surface py-2 pr-2 pl-3.5"
        >
          <label htmlFor={`distribuir-${index}`} className="grow font-semibold">
            {category}
          </label>
          <input
            id={`distribuir-${index}`}
            type="text"
            inputMode="decimal"
            placeholder="0 MT"
            value={amounts[category] ?? ''}
            onChange={(event) => onChange(category, event.target.value)}
            className="h-11 w-30 rounded-xl border border-border px-3 text-right font-semibold focus:border-primary focus:outline-none"
          />
        </div>
      ))}

      <p className="text-sm leading-relaxed text-muted">
        Dica: começa pelo que não pode faltar — comida, transporte e contas da casa.
      </p>
    </StepLayout>
  )
}
