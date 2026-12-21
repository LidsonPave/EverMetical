import { useState } from 'react'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Month } from '../../domain/dates'
import type { Category } from '../../domain/models/category'
import { applyDistribution } from '../../domain/services/budgetService'
import type { ServiceContext } from '../../domain/services/context'

/** Uma única operação de cada vez. A validação definitiva é feita, de forma atómica,
 * por applyDistribution no serviço financeiro. */
export function QuickDistribution({
  categories,
  month,
  readyToAssign,
  context,
  onDone,
}: {
  categories: readonly Category[]
  month: Month
  readyToAssign: Centavos
  context: ServiceContext
  onDone: (amount: Centavos) => void
}) {
  const [selectedId, setSelectedId] = useState(categories[0]?.id ?? '')
  const [amountText, setAmountText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const parsed = amountText.trim() ? parseMoneyInput(amountText) : null
  const valid =
    parsed !== null &&
    parsed > 0 &&
    parsed <= readyToAssign &&
    categories.some((c) => c.id === selectedId)
  const exceed = parsed !== null && parsed > readyToAssign

  return (
    <form
      noValidate
      data-hide-add-button
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || busy || parsed === null) return
        setBusy(true)
        setError(null)
        void applyDistribution(
          { month, entries: [{ categoryId: selectedId, amount: parsed }] },
          context,
        )
          .then(() => onDone(parsed))
          .catch((caught: unknown) => {
            setError(
              caught instanceof Error ? caught.message : 'Não foi possível reservar o dinheiro.',
            )
            setBusy(false)
          })
      }}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <div>
        <p className="text-sm text-muted">Tens por distribuir</p>
        <p className="mt-1 text-2xl font-bold text-primary">{formatMoney(readyToAssign)}</p>
      </div>
      <label className="flex flex-col gap-2 text-sm font-semibold">
        Para que envelope?
        <select
          aria-label="Envelope para reservar"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          className="h-12 w-full rounded-xl border border-border bg-background px-3 text-base text-text focus:border-primary focus:outline-none"
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-semibold">
        Quanto vais reservar?
        <span className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:border-primary">
          <input
            aria-label="Valor a reservar"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            aria-invalid={Boolean(exceed || (amountText.trim() && (!parsed || parsed <= 0)))}
            className="h-12 min-w-0 flex-1 bg-transparent text-xl font-semibold text-text outline-none"
          />
          <span className="text-muted">MT</span>
        </span>
      </label>
      <button
        type="button"
        onClick={() => setAmountText(formatMoneyInput(readyToAssign))}
        className="min-h-10 self-start text-sm font-semibold text-primary"
      >
        Reservar tudo ({formatMoney(readyToAssign)})
      </button>
      {exceed ? (
        <p role="alert" className="text-sm text-danger">
          Só tens {formatMoney(readyToAssign)} por distribuir.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!valid || busy}
        className="min-h-12 rounded-xl bg-primary px-4 font-semibold text-on-accent disabled:opacity-50"
      >
        {busy ? 'A guardar…' : 'Reservar dinheiro'}
      </button>
      <p className="text-caption text-muted">
        O dinheiro continua na tua conta. Apenas fica reservado para este envelope.
      </p>
    </form>
  )
}
