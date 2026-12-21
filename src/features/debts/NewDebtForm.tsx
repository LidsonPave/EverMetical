import { ArrowDownLeft, ArrowUpRight, CalendarDays, Check, Info, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { isLocalDate, type LocalDate } from '../../domain/dates'
import { formatMoney, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import type { DebtDirection } from '../../domain/models/debt'
import type { ServiceContext } from '../../domain/services/context'
import { createDebt } from '../../domain/services/debtService'

const INPUT_CLASS =
  'min-h-12 w-full rounded-xl border border-border bg-background/40 px-3.5 text-base text-text placeholder:text-muted focus:border-primary focus:outline-2 focus:outline-offset-1 focus:outline-primary'

interface NewDebtFormProps {
  direction: DebtDirection
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  today: LocalDate
  context: ServiceContext
  onCancel: () => void
  onSaved: () => void
}

function SectionTitle({
  number,
  title,
  detail,
}: {
  number: number
  title: string
  detail?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary"
      >
        {number}
      </span>
      <div className="min-w-0">
        <h3 className="font-bold">{title}</h3>
        {detail ? <p className="mt-0.5 text-sm text-muted">{detail}</p> : null}
      </div>
    </div>
  )
}

function ChoiceCard({
  selected,
  onClick,
  icon,
  title,
  hint,
}: {
  selected: boolean
  onClick: () => void
  icon: ReactNode
  title: string
  hint?: string
}) {
  return (
    <button
      type="button"
      aria-label={title}
      aria-pressed={selected}
      onClick={onClick}
      className={`flex min-h-14 w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        selected ? 'border-primary bg-primary/10 shadow-sm' : 'border-border bg-background/30'
      }`}
    >
      <span className={`shrink-0 ${selected ? 'text-primary' : 'text-muted'}`}>
        {selected ? <Check aria-hidden="true" size={20} strokeWidth={3} /> : icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        {hint ? <span className="text-sm leading-snug text-muted">{hint}</span> : null}
      </span>
    </button>
  )
}

/** Registar dívida e empréstimo: formulário guiado e acessível, sem alterar regras financeiras. */
export function NewDebtForm({
  direction,
  accounts,
  balances,
  today,
  context,
  onCancel,
  onSaved,
}: NewDebtFormProps) {
  const payable = direction === 'payable'
  const [person, setPerson] = useState('')
  const [amountText, setAmountText] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [received, setReceived] = useState<boolean | null>(payable ? null : true)
  const [accountId, setAccountId] = useState<string | null>(
    accounts.length === 1 ? (accounts[0]?.id ?? null) : null,
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = amountText.trim() === '' ? null : parseMoneyInput(amountText)
  const amountInvalid = amountText.trim() !== '' && (amount === null || amount === 0)
  const dueInvalid = dueDate !== '' && !isLocalDate(dueDate)
  const needsAccount = !payable || received === true
  const missing: string[] = []
  if (person.trim() === '') missing.push('o nome')
  if (amount === null || amount === 0) missing.push('o valor')
  if (payable && received === null) missing.push('como foi a dívida')
  if (needsAccount && accountId === null) missing.push('a conta')
  if (dueInvalid) missing.push('uma data válida')

  const save = async () => {
    if (missing.length > 0 || amount === null || saving) return
    setSaving(true)
    setError(null)
    try {
      const due = dueDate === '' ? {} : { dueDate }
      if (payable) {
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

  const progressStarted =
    person.trim() !== '' ||
    amountText.trim() !== '' ||
    dueDate !== '' ||
    (payable && received !== null)

  return (
    <form
      noValidate
      data-hide-add-button
      aria-label={payable ? 'Nova dívida' : 'Novo empréstimo'}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex min-w-0 flex-col gap-5 rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-5"
    >
      <header className="flex items-start gap-3 border-b border-border pb-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {payable ? (
            <ArrowDownLeft aria-hidden="true" size={25} />
          ) : (
            <ArrowUpRight aria-hidden="true" size={25} />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold">
            {payable ? 'Nova dívida: eu devo' : 'Emprestei dinheiro'}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {payable
              ? 'Regista quanto deves para acompanhares os pagamentos.'
              : 'Regista o que emprestaste para saberes quanto falta receber.'}
          </p>
        </div>
      </header>

      <section aria-label="Pessoa e valor" className="flex flex-col gap-3">
        <SectionTitle
          number={1}
          title="Pessoa e valor"
          detail="Começa pelo nome e pelo valor combinado."
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="divida-pessoa" className="text-sm font-semibold">
            {payable ? 'A quem deves?' : 'A quem emprestaste?'}
          </label>
          <input
            id="divida-pessoa"
            type="text"
            autoComplete="off"
            autoFocus
            required
            placeholder={payable ? 'Ex.: Tio João, Loja do bairro' : 'Ex.: Ana'}
            value={person}
            onChange={(event) => setPerson(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="divida-valor" className="text-sm font-semibold">
            Quanto?
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background/40 px-3.5 focus-within:border-primary focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-primary">
            <input
              id="divida-valor"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              required
              placeholder="0"
              value={amountText}
              aria-invalid={amountInvalid}
              onChange={(event) => setAmountText(event.target.value)}
              className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
            />
            <span className="shrink-0 font-semibold text-muted">MT</span>
          </div>
          {amountInvalid ? (
            <p role="alert" className="text-sm font-medium text-danger">
              Escreve um valor maior do que zero, por exemplo 5 000.
            </p>
          ) : null}
        </div>
      </section>

      <section
        aria-label="Como foi a dívida"
        className="flex flex-col gap-3 border-t border-border pt-4"
      >
        <SectionTitle
          number={2}
          title={payable ? 'Como aconteceu?' : 'De onde saiu o dinheiro?'}
          detail={
            payable
              ? 'Escolhe a situação que corresponde à dívida.'
              : 'Escolhe a conta usada para emprestar.'
          }
        />
        {payable ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Como foi?</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ChoiceCard
                selected={received === true}
                onClick={() => setReceived(true)}
                icon={<Wallet aria-hidden="true" size={20} />}
                title="Recebi o dinheiro"
                hint="Entrou dinheiro numa conta minha."
              />
              <ChoiceCard
                selected={received === false}
                onClick={() => setReceived(false)}
                icon={<Info aria-hidden="true" size={20} />}
                title="Comprei fiado / a crédito"
                hint="Não entrou dinheiro. Fiquei a dever."
              />
            </div>
          </fieldset>
        ) : null}
        {needsAccount ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">
              {payable ? 'Em que conta entrou?' : 'De que conta saiu?'}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {accounts.map((account) => (
                <ChoiceCard
                  key={account.id}
                  selected={accountId === account.id}
                  onClick={() => setAccountId(account.id)}
                  icon={<Wallet aria-hidden="true" size={20} />}
                  title={account.name}
                  hint={`Saldo: ${formatMoney(balances.get(account.id) ?? 0)}`}
                />
              ))}
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-primary/10 p-3 text-sm leading-relaxed">
              <Info aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-primary" />
              <span>
                {payable
                  ? 'Entra em Por distribuir, mas não conta como receita: é dinheiro que vais devolver.'
                  : 'O dinheiro sai da conta e de Dinheiro emprestado. Quando o receberes, volta a Por distribuir.'}
              </span>
            </p>
          </fieldset>
        ) : received === false ? (
          <p className="flex items-start gap-2 rounded-xl bg-primary/10 p-3 text-sm leading-relaxed">
            <Info aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>Nenhum dinheiro entra. Fica só registado quanto deves.</span>
          </p>
        ) : null}
      </section>

      <section aria-label="Prazo" className="flex flex-col gap-3 border-t border-border pt-4">
        <SectionTitle
          number={3}
          title="Prazo"
          detail="Podes deixar em branco se ainda não combinaram uma data."
        />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="divida-data"
            className="flex flex-wrap items-center gap-2 text-sm font-semibold"
          >
            <CalendarDays aria-hidden="true" size={17} className="text-muted" />
            {payable ? 'Até quando vais pagar?' : 'Até quando vão devolver?'}
            <span className="font-normal text-muted">(opcional)</span>
          </label>
          <input
            id="divida-data"
            type="date"
            min={today}
            value={dueDate}
            aria-invalid={dueInvalid}
            onChange={(event) => setDueDate(event.target.value)}
            className={INPUT_CLASS}
          />
          {payable && dueDate !== '' && !dueInvalid ? (
            <p className="text-sm leading-relaxed text-muted">
              A app cria uma meta para juntares o dinheiro a tempo.
            </p>
          ) : null}
        </div>
      </section>

      <footer className="flex flex-col gap-2 border-t border-border pt-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        {progressStarted && missing.length > 0 ? (
          <p className="text-sm text-muted">Falta preencher: {missing.join(', ')}.</p>
        ) : null}
        <Button
          type="submit"
          disabled={missing.length > 0 || saving}
          className="flex items-center justify-center gap-2"
        >
          <Check aria-hidden="true" size={18} />
          {saving ? 'A guardar…' : 'Guardar'}
        </Button>
        <Button variant="text" onClick={onCancel} className="text-muted">
          Cancelar
        </Button>
        <p className="text-center text-sm text-muted">
          Nada é registado antes de tocares em Guardar.
        </p>
      </footer>
    </form>
  )
}
