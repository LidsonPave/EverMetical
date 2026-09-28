import { Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import {
  answer,
  assignedSoFar,
  back,
  currentItem,
  guidedIntro,
  guidedQuestion,
  guidedReaction,
  guidedSummary,
  guidedTooMuch,
  plan,
  remaining,
  skip,
  startGuided,
  stop,
  type GuidedAnswer,
  type GuidedItem,
  type GuidedState,
} from '../../domain/evi/guidedDistribution'
import type { EviText as EviTextValue } from '../../domain/evi/types'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import { EviText } from './EviText'

/** Balão da Evi (à esquerda). */
function EviBubble({ children, live = false }: { children: ReactNode; live?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15">
        <Sparkles aria-hidden="true" size={16} className="text-primary" />
      </span>
      <p
        aria-live={live ? 'polite' : undefined}
        className="rounded-2xl rounded-tl-md bg-surface px-3.5 py-2.5 shadow-sm ring-1 ring-border"
      >
        <span className="sr-only">Evi: </span>
        {children}
      </p>
    </div>
  )
}

/** Resposta da pessoa (à direita). */
function MyBubble({ children }: { children: ReactNode }) {
  return (
    <p className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md bg-primary px-3.5 py-2 font-semibold text-on-accent">
      <span className="sr-only">Tu: </span>
      {children}
    </p>
  )
}

interface GuidedDistributionProps {
  total: Centavos
  items: readonly GuidedItem[]
  /** Grava o plano de uma só vez; se falhar, nada fica gravado (DE1). */
  onConfirm: (plan: GuidedAnswer[]) => Promise<void>
  onCancel: () => void
  confirmLabel?: string
}

/**
 * Distribuição guiada com a Evi (EVI §7.1): uma pergunta de cada vez, o impacto de cada
 * resposta e um resumo antes de gravar. Parece uma conversa, mas cada decisão é da pessoa.
 */
export function GuidedDistribution({
  total,
  items,
  onConfirm,
  onCancel,
  confirmLabel = 'Confirmar distribuição',
}: GuidedDistributionProps) {
  const [state, setState] = useState<GuidedState>(() => startGuided(total, items))
  const item = currentItem(state)
  const [text, setText] = useState(() =>
    item?.suggestion !== undefined ? formatMoneyInput(Math.min(item.suggestion, total)) : '',
  )
  const [tooMuch, setTooMuch] = useState<Centavos | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const left = remaining(state)
  const assigned = assignedSoFar(state)
  const progress = total > 0 ? Math.min(assigned / total, 1) : 0
  const value = text.trim() === '' ? null : parseMoneyInput(text)
  const invalid = text.trim() !== '' && value === null

  const goTo = (next: GuidedState) => {
    setState(next)
    setTooMuch(null)
    setError(null)
    const nextItem = currentItem(next)
    const nextLeft = remaining(next)
    setText(
      nextItem?.suggestion !== undefined
        ? formatMoneyInput(Math.min(nextItem.suggestion, nextLeft))
        : '',
    )
  }

  const reserve = (amount: Centavos) => {
    const result = answer(state, amount)
    if (result.ok) goTo(result.state)
    else if (result.reason === 'tooMuch') setTooMuch(result.max)
  }

  const confirm = async () => {
    setSaving(true)
    setError(null)
    try {
      await onConfirm(plan(state))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  const reaction = guidedReaction(state)
  const lastAnswer = state.answers[state.answers.length - 1]
  const decided = state.answers
    .map((entry) => ({ entry, name: items.find((candidate) => candidate.key === entry.key)?.name }))
    .filter(({ entry }) => entry.amount > 0)

  const bubble = (value: EviTextValue, emoji?: string) => (
    <>
      <EviText text={value} />
      {emoji ? <span aria-hidden="true"> {emoji}</span> : null}
    </>
  )

  return (
    <div data-hide-add-button className="flex flex-col gap-4">
      <section
        aria-label="Distribuição"
        className="flex flex-col gap-2 rounded-2xl bg-brand-petrol p-4 text-on-petrol"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-on-petrol/80">Já com missão</span>
          <span className="font-semibold">
            {formatMoney(assigned)} de {formatMoney(total)}
          </span>
        </div>
        <div className="h-2 rounded-full bg-on-petrol/20" aria-hidden="true">
          <div
            className="h-2 rounded-full bg-highlight"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-on-petrol/80">Falta distribuir</span>
          <span className="text-xl font-bold text-highlight" aria-live="polite">
            {formatMoney(left)}
          </span>
        </div>
      </section>

      <div className="flex flex-col gap-3">
        {state.answers.length === 0 ? <EviBubble>{bubble(guidedIntro(state))}</EviBubble> : null}
        {lastAnswer ? (
          <MyBubble>
            {lastAnswer.amount > 0 ? formatMoney(lastAnswer.amount) : 'Nada agora'}
          </MyBubble>
        ) : null}
        {reaction ? (
          <EviBubble live>{bubble(reaction, lastAnswer?.amount ? '👍' : undefined)}</EviBubble>
        ) : null}

        {item ? (
          <>
            <EviBubble live>{bubble(guidedQuestion(item))}</EviBubble>
            {tooMuch !== null ? <EviBubble live>{bubble(guidedTooMuch(tooMuch))}</EviBubble> : null}
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                if (value !== null) reserve(value)
              }}
              className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3"
            >
              <label htmlFor="guiada-valor" className="text-sm font-semibold">
                Valor para {item.name}
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-border px-3 focus-within:border-primary">
                <input
                  id="guiada-valor"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  autoFocus
                  placeholder="0"
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value)
                    setTooMuch(null)
                  }}
                  className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
                />
                <span className="font-semibold text-muted">MT</span>
              </div>
              {invalid ? (
                <p role="alert" className="text-sm font-medium text-danger">
                  Escreve só o número, por exemplo 1500 ou 150,50.
                </p>
              ) : null}
              {tooMuch !== null ? (
                <Button onClick={() => reserve(tooMuch)}>Reservar {formatMoney(tooMuch)}</Button>
              ) : (
                <Button type="submit" disabled={value === null || value === 0}>
                  Reservar
                </Button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="text" onClick={() => goTo(skip(state))}>
                  Nada agora
                </Button>
                <Button variant="text" onClick={() => goTo(stop(state))}>
                  Parar aqui
                </Button>
              </div>
            </form>
            <div className="flex justify-between gap-2">
              {state.answers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => goTo(back(state))}
                  className="min-h-11 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Voltar à anterior
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onCancel}
                className="min-h-11 text-sm font-semibold text-muted focus-visible:outline-2 focus-visible:outline-primary"
              >
                Sair sem gravar
              </button>
            </div>
          </>
        ) : (
          <section
            aria-label="Resumo"
            className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
          >
            <h2 className="font-bold">Vou reservar:</h2>
            {decided.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {decided.map(({ entry, name }) => (
                  <li key={entry.key} className="flex justify-between gap-3">
                    <span>{name}</span>
                    <span className="font-semibold">{formatMoney(entry.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Ainda não escolheste nenhum valor.</p>
            )}
            <p className="text-sm">
              <span className="font-semibold text-primary">Evi: </span>
              {bubble(guidedSummary(state), left <= 0 && decided.length > 0 ? '🎉' : undefined)}
            </p>
            {error ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {error}
              </p>
            ) : null}
            <Button onClick={() => void confirm()} disabled={saving || decided.length === 0}>
              {saving ? 'A guardar…' : confirmLabel}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="text" onClick={() => goTo(back(state))}>
                Voltar a mudar
              </Button>
              <Button variant="text" onClick={onCancel}>
                Sair sem gravar
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
