import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { GuidedAnswer } from '../../domain/evi/guidedDistribution'
import { formatMoney, parseMoneyInput, type Centavos } from '../../domain/money'
import { SUGGESTED_GROUPS } from '../../domain/onboarding/catalog'
import { GuidedDistribution } from '../evi/GuidedDistribution'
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
  /** Distribuição guiada confirmada: grava o primeiro acesso com estes valores (DE1). */
  onFinishGuided: (plan: GuidedAnswer[]) => Promise<void>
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
  onFinishGuided,
}: DistributeStepProps) {
  // Com dinheiro, a Evi oferece ajuda (EVI §9); "Prefiro fazer sozinho" deixa só os campos.
  const [mode, setMode] = useState<'offer' | 'manual' | 'guided'>(total > 0 ? 'offer' : 'manual')

  if (mode === 'guided') {
    return (
      <StepLayout
        label="Passo 4 de 4"
        progress={1}
        title="Dá uma missão ao teu dinheiro"
        description="A Evi pergunta, tu decides. Nada fica gravado até confirmares."
        onBack={() => setMode('offer')}
        footer={null}
      >
        <GuidedDistribution
          total={total}
          items={categories.map((name) => ({
            key: name,
            name,
            group: SUGGESTED_GROUPS.find((group) => group.categories.includes(name))?.name ?? '',
            alreadyAssigned: 0,
          }))}
          confirmLabel="Confirmar e concluir"
          onCancel={() => setMode('manual')}
          onConfirm={onFinishGuided}
        />
      </StepLayout>
    )
  }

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
      {mode === 'offer' ? (
        <section
          aria-label="Evi"
          className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4"
        >
          <p className="flex items-start gap-2">
            <Sparkles aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>
              Já temos <strong>{formatMoney(total)}</strong>. Agora precisamos decidir para que esse
              dinheiro serve.
            </span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => setMode('guided')}>Quero ajuda</Button>
            <Button variant="text" onClick={() => setMode('manual')}>
              Prefiro fazer sozinho
            </Button>
          </div>
          <p className="text-sm text-muted">
            Com ajuda, pergunto categoria a categoria e tu decides cada valor.
          </p>
        </section>
      ) : null}
      {total === 0 ? (
        <p className="flex items-start gap-2 rounded-2xl bg-primary/10 p-4">
          <Sparkles aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-primary" />
          <span>Quando o dinheiro entrar, eu ajudo-te a dar-lhe uma missão.</span>
        </p>
      ) : null}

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
