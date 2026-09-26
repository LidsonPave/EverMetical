import { Info } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { isLocalDate, type LocalDate } from '../../domain/dates'
import { formatMoney, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import type { DebtDirection } from '../../domain/models/debt'
import type { ServiceContext } from '../../domain/services/context'
import { createDebt } from '../../domain/services/debtService'

const INPUT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'

interface NewDebtFormProps {
  direction: DebtDirection
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  today: LocalDate
  context: ServiceContext
  onCancel: () => void
  onSaved: () => void
}

/** Registar uma dívida (D23): quem, quanto, até quando e como foi. */
export function NewDebtForm({
  direction,
  accounts,
  balances,
  today,
  context,
  onCancel,
  onSaved,
}: NewDebtFormProps) {
  const [person, setPerson] = useState('')
  const [amountText, setAmountText] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [received, setReceived] = useState<boolean | null>(direction === 'payable' ? null : true)
  const [accountId, setAccountId] = useState<string | null>(
    accounts.length === 1 ? (accounts[0]?.id ?? null) : null,
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = amountText.trim() === '' ? null : parseMoneyInput(amountText)
  const amountInvalid = amountText.trim() !== '' && (amount === null || amount === 0)
  const dueInvalid = dueDate !== '' && !isLocalDate(dueDate)
  const needsAccount = direction === 'receivable' || received === true

  const missing: string[] = []
  if (person.trim() === '') missing.push('o nome')
  if (amount === null || amount === 0) missing.push('o valor')
  if (direction === 'payable' && received === null) missing.push('como foi')
  if (needsAccount && accountId === null) missing.push('a conta')
  if (dueInvalid) missing.push('uma data válida')

  const save = async () => {
    if (missing.length > 0 || amount === null) return
    setSaving(true)
    setError(null)
    try {
      const due = dueDate === '' ? {} : { dueDate }
      if (direction === 'payable') {
        await createDebt(
          {
            direction,
            personName: person,
            amount,
            ...due,
            ...(received && accountId ? { received: { accountId, date: today } } : {}),
          },
          context,
        )
      } else {
        await createDebt(
          {
            direction,
            personName: person,
            amount,
            ...due,
            accountId: accountId ?? '',
            date: today,
          },
          context,
        )
      }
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
      aria-label={direction === 'payable' ? 'Nova dívida' : 'Novo empréstimo'}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="text-lg font-bold">
        {direction === 'payable' ? 'Nova dívida: eu devo' : 'Emprestei dinheiro'}
      </h2>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="divida-pessoa" className="text-sm font-semibold">
          {direction === 'payable' ? 'A quem deves?' : 'A quem emprestaste?'}
        </label>
        <input
          id="divida-pessoa"
          type="text"
          autoComplete="off"
          autoFocus
          placeholder={direction === 'payable' ? 'Ex.: Tio João, Loja do bairro' : 'Ex.: Ana'}
          value={person}
          onChange={(event) => setPerson(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="divida-valor" className="text-sm font-semibold">
          Quanto?
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
          <input
            id="divida-valor"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={amountText}
            aria-invalid={amountInvalid}
            onChange={(event) => setAmountText(event.target.value)}
            className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
          />
          <span className="font-semibold text-muted">MT</span>
        </div>
        {amountInvalid ? (
          <p role="alert" className="text-sm font-medium text-danger">
            Escreve um valor maior do que zero, por exemplo 5 000.
          </p>
        ) : direction === 'payable' ? (
          <p className="text-sm text-muted">Se combinaram juros, escreve o total que vais pagar.</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="divida-data" className="text-sm font-semibold">
          {direction === 'payable' ? 'Até quando vais pagar?' : 'Até quando vão devolver?'}{' '}
          <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id="divida-data"
          type="date"
          min={today}
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          className={INPUT_CLASS}
        />
        {direction === 'payable' && dueDate !== '' && !dueInvalid ? (
          <p className="text-sm text-muted">
            A app cria uma meta para juntares o dinheiro a tempo.
          </p>
        ) : null}
      </div>

      {direction === 'payable' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Como foi?</legend>
          <div className="flex flex-wrap gap-2">
            <Chip selected={received === true} onClick={() => setReceived(true)}>
              Recebi o dinheiro
            </Chip>
            <Chip selected={received === false} onClick={() => setReceived(false)}>
              Comprei fiado / a crédito
            </Chip>
          </div>
          {received === false ? (
            <p className="flex gap-2 text-sm text-muted">
              <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
              <span>Nenhum dinheiro entra. Fica só registado quanto deves.</span>
            </p>
          ) : null}
        </fieldset>
      ) : null}

      {needsAccount ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">
            {direction === 'payable' ? 'Em que conta entrou?' : 'De que conta saiu?'}
          </legend>
          <div className="flex flex-wrap gap-2">
            {accounts.map((account) => (
              <Chip
                key={account.id}
                selected={accountId === account.id}
                onClick={() => setAccountId(account.id)}
                hint={formatMoney(balances.get(account.id) ?? 0)}
              >
                {account.name}
              </Chip>
            ))}
          </div>
          <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm">
            <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
            <span>
              {direction === 'payable'
                ? 'Entra no Por distribuir, mas não conta como receita: é dinheiro que vais devolver.'
                : 'Sai da conta e da categoria "Dinheiro emprestado". Quando te devolverem, volta ao Por distribuir.'}
            </span>
          </p>
        </fieldset>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {missing.length > 0 ? (
        <p className="text-center text-sm text-muted">Falta: {missing.join(', ')}.</p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={missing.length > 0 || saving}>
          {saving ? 'A guardar…' : 'Guardar'}
        </Button>
      </div>
    </form>
  )
}
