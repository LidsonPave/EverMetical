import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import { adjustAccountBalance } from '../../domain/services/accountService'
import type { ServiceContext } from '../../domain/services/context'

interface AdjustBalanceFormProps {
  account: Account
  balance: Centavos
  context: ServiceContext
  onCancel: () => void
  onSaved: () => void
}

/** Corrigir saldo (RO-11): a pessoa diz quanto tem realmente; a diferença vira um ajuste. */
export function AdjustBalanceForm({
  account,
  balance,
  context,
  onCancel,
  onSaved,
}: AdjustBalanceFormProps) {
  const [text, setText] = useState(balance >= 0 ? formatMoneyInput(balance) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const actual = text.trim() === '' ? null : parseMoneyInput(text)
  const difference = actual === null ? 0 : actual - balance
  const inputId = `saldo-real-${account.id}`

  const save = async () => {
    if (actual === null || difference === 0) return
    setSaving(true)
    setError(null)
    try {
      await adjustAccountBalance({ accountId: account.id, actualBalance: actual }, context)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  return (
    <form
      noValidate
      data-hide-add-button
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-3 border-t border-border pt-3 pb-3.5"
    >
      <p className="text-sm text-muted">
        A app calcula {formatMoney(balance)}. Se não bate certo com o que tens, escreve o valor
        real.
      </p>
      <label htmlFor={inputId} className="font-semibold">
        Quanto tens realmente em {account.name}?
      </label>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          placeholder="0"
          value={text}
          aria-invalid={text.trim() !== '' && actual === null}
          onChange={(event) => setText(event.target.value)}
          className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
        />
        <span className="font-semibold text-muted">MT</span>
      </div>

      {text.trim() !== '' && actual === null ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Escreve só números, por exemplo 2 000 ou 150,50.
        </p>
      ) : difference === 0 ? (
        <p className="text-sm text-muted">O saldo está certo.</p>
      ) : (
        <p className="text-sm" aria-live="polite">
          Ajuste de{' '}
          <strong>
            {difference > 0 ? '+' : ''}
            {formatMoney(difference)}
          </strong>
          .{' '}
          {difference > 0
            ? 'Este dinheiro entra no Por distribuir.'
            : 'Este valor sai do Por distribuir.'}{' '}
          Fica registado nos movimentos.
        </p>
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={actual === null || difference === 0 || saving}>
          {saving ? 'A guardar…' : 'Corrigir saldo'}
        </Button>
      </div>
    </form>
  )
}
