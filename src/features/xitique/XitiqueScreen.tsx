import { CircleCheck, Circle, Plus, Star, TriangleAlert, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { calculateAccountBalances } from '../../domain/budget/calculateBudget'
import { formatDayLabel, type LocalDate } from '../../domain/dates'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import {
  archiveXitique,
  deleteXitique,
  payContribution,
  receivePayout,
  setMyTurn,
} from '../../domain/services/xitiqueService'
import {
  summarizeXitique,
  type XitiqueRound,
  type XitiqueSummary,
} from '../../domain/xitique/xitiqueSummary'
import { screenTip } from '../../domain/evi/guideEngine'
import { EviCard } from '../evi/EviCard'
import { ExplainToggle } from '../evi/ExplainToggle'
import { useEvi } from '../evi/useEvi'
import { useLedger } from '../transactions/useLedger'
import { FREQUENCY_LABELS, NewXitiqueForm } from './NewXitiqueForm'

type Action = { kind: 'pay'; round: number } | { kind: 'receive' } | null

function roundText(round: XitiqueRound, today: LocalDate): { label: string; className: string } {
  const day = formatDayLabel(round.date, today)
  switch (round.status) {
    case 'paid':
      return { label: `${day} · Paga`, className: 'text-muted' }
    case 'overdue':
      return { label: `${day} · Por pagar (atrasada)`, className: 'text-danger' }
    case 'dueSoon':
      return { label: `${day} · Por pagar`, className: 'text-warning' }
    case 'upcoming':
      return { label: `${day} · Por pagar`, className: 'text-muted' }
  }
}

interface AccountPickerProps {
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  value: string | null
  onChange: (id: string) => void
  legend: string
}

function AccountPicker({ accounts, balances, value, onChange, legend }: AccountPickerProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {accounts.map((account) => (
          <Chip
            key={account.id}
            selected={value === account.id}
            onClick={() => onChange(account.id)}
            hint={formatMoney(balances.get(account.id) ?? 0)}
          >
            {account.name}
          </Chip>
        ))}
      </div>
    </fieldset>
  )
}

interface GroupDetailProps {
  summary: XitiqueSummary
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  today: LocalDate
  context: ServiceContext
  onDone: () => void
}

/** As voltas do grupo, com "Paguei" e "Recebi" (D24). */
function GroupDetail({ summary, accounts, balances, today, context, onDone }: GroupDetailProps) {
  const { group, rounds, payout, received, myRound, finished } = summary
  const [action, setAction] = useState<Action>(null)
  const [accountId, setAccountId] = useState<string | null>(
    accounts.length === 1 ? (accounts[0]?.id ?? null) : null,
  )
  const [amountText, setAmountText] = useState(formatMoneyInput(payout))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasMovements = summary.totalPaid > 0 || received > 0
  const amount = parseMoneyInput(amountText)

  const run = async (operation: () => Promise<unknown>) => {
    setSaving(true)
    setError(null)
    try {
      await operation()
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  const confirmBox = (content: ReactNode, onConfirm: () => void, ready: boolean) => (
    <div data-hide-add-button className="flex flex-col gap-3 rounded-xl bg-background p-3">
      {content}
      <AccountPicker
        accounts={accounts}
        balances={balances}
        value={accountId}
        onChange={setAccountId}
        legend={action?.kind === 'receive' ? 'Em que conta entrou?' : 'De que conta saiu?'}
      />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={() => setAction(null)}>
          Cancelar
        </Button>
        <Button disabled={!ready || accountId === null || saving} onClick={onConfirm}>
          Confirmar
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3">
      {group.myTurn === null ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`vez-${group.id}`} className="text-sm font-semibold">
            Já sabes a tua vez de receber?
          </label>
          <select
            id={`vez-${group.id}`}
            value=""
            onChange={(event) => {
              const turn = Number(event.target.value)
              if (turn > 0) void run(() => setMyTurn(group.id, turn, context))
            }}
            className="h-12 rounded-xl border border-border bg-surface px-3"
          >
            <option value="">Ainda não sei</option>
            {rounds.map((round) => (
              <option key={round.number} value={String(round.number)}>
                {round.number}.ª volta — {formatDayLabel(round.date, today)}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <ol className="flex flex-col gap-2">
        {rounds.map((round) => {
          const text = roundText(round, today)
          const paying = action?.kind === 'pay' && action.round === round.number
          return (
            <li key={round.number} className="flex flex-col gap-2">
              <div className="flex items-center gap-2.5">
                {round.status === 'paid' ? (
                  <CircleCheck aria-hidden="true" size={20} className="shrink-0 text-primary" />
                ) : round.status === 'overdue' ? (
                  <TriangleAlert aria-hidden="true" size={20} className="shrink-0 text-danger" />
                ) : (
                  <Circle aria-hidden="true" size={20} className="shrink-0 text-muted" />
                )}
                <span className="flex grow flex-col">
                  <span className="font-semibold">
                    {round.number}.ª volta
                    {round.isMyTurn ? ' · a tua vez' : ''}
                  </span>
                  <span className={`text-sm ${text.className}`}>{text.label}</span>
                </span>
                {round.status !== 'paid' && !paying ? (
                  <button
                    type="button"
                    onClick={() => setAction({ kind: 'pay', round: round.number })}
                    className="min-h-11 shrink-0 rounded-xl border border-primary px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    Paguei
                  </button>
                ) : null}
              </div>
              {paying
                ? confirmBox(
                    <p className="text-sm">
                      Quota da {round.number}.ª volta:{' '}
                      <strong>{formatMoney(group.contributionAmount)}</strong>. Sai da categoria
                      "Xitique: {group.name}".
                    </p>,
                    () =>
                      void run(() =>
                        payContribution(
                          group.id,
                          { round: round.number, accountId: accountId ?? '', date: today },
                          context,
                        ),
                      ),
                    true,
                  )
                : null}
            </li>
          )
        })}
      </ol>

      {myRound ? (
        received > 0 ? (
          <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm">
            <Star aria-hidden="true" size={18} className="shrink-0 text-primary" />
            <span>Já recebeste {formatMoney(received)} neste grupo.</span>
          </p>
        ) : action?.kind === 'receive' ? (
          confirmBox(
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`recebido-${group.id}`} className="text-sm font-semibold">
                Quanto recebeste?
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
                <input
                  id={`recebido-${group.id}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={amountText}
                  onChange={(event) => setAmountText(event.target.value)}
                  className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
                />
                <span className="font-semibold text-muted">MT</span>
              </div>
              <p className="text-sm text-muted">
                Entra no Por distribuir e não conta como receita. Depois dás-lhe uma missão.
              </p>
            </div>,
            () =>
              void run(() =>
                receivePayout(
                  group.id,
                  { accountId: accountId ?? '', amount: amount ?? 0, date: today },
                  context,
                ),
              ),
            amount !== null && amount > 0,
          )
        ) : (
          <Button variant="highlight" onClick={() => setAction({ kind: 'receive' })}>
            Recebi os {formatMoney(payout)} da minha vez
          </Button>
        )
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      {finished ? (
        <Button variant="text" onClick={() => void run(() => archiveXitique(group.id, context))}>
          Terminado ✓ · Arquivar
        </Button>
      ) : null}
      {!hasMovements ? (
        confirmDelete ? (
          <div role="alertdialog" aria-label="Apagar grupo" className="flex flex-col gap-2">
            <p className="text-sm">Apagar este grupo? Serve para grupos criados por engano.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="text" onClick={() => setConfirmDelete(false)}>
                Não apagar
              </Button>
              <Button
                variant="danger"
                disabled={saving}
                onClick={() => void run(() => deleteXitique(group.id, context))}
              >
                Sim, apagar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="dangerText" onClick={() => setConfirmDelete(true)}>
            Apagar (criei por engano)
          </Button>
        )
      ) : null}
    </div>
  )
}

/** Xitique (RF16, D24): grupos, voltas, quotas e a minha vez. */
export function XitiqueScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const evi = useEvi(context)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir o Xitique"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') {
    return <ScreenHeader title="Xitique" />
  }

  const { ledger } = state
  const tip = evi.visible(screenTip('xitique', ledger, evi.state))
  const today = ledger.snapshot.today
  const accounts = ledger.accounts.filter((account) => account.status === 'active')
  const balances = calculateAccountBalances(ledger.snapshot)
  const summaries = ledger.xitiqueGroups
    .filter((group) => group.status === 'active')
    .map((group) => summarizeXitique(group, ledger.snapshot.transactions, today))
  const done = () => {
    setOpenId(null)
    setAdding(false)
    reload()
  }

  return (
    <>
      <ScreenHeader
        title="Xitique"
        help={<ExplainToggle concept="xitique" label="O que é o Xitique?" />}
      />
      {tip ? (
        <div className="mb-4">
          <EviCard message={tip} onDismiss={evi.dismiss} />
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        {summaries.length === 0 && !adding ? (
          <p className="rounded-2xl border border-border bg-surface p-4 text-muted">
            Ainda não tens grupos. Cria um para a app te lembrar das quotas e da tua vez.
          </p>
        ) : null}

        {summaries.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {summaries.map((summary) => {
              const { group, myRound, payout, overdueCount, nextDue } = summary
              const paidCount = summary.rounds.filter((round) => round.status === 'paid').length
              const open = openId === group.id
              return (
                <li
                  key={group.id}
                  className="rounded-2xl border border-border bg-surface px-4 py-3"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : group.id)}
                    className="flex w-full flex-col gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="flex items-center gap-2">
                      <Users aria-hidden="true" size={20} className="shrink-0 text-primary" />
                      <span className="grow truncate font-semibold">{group.name}</span>
                    </span>
                    <span className="text-sm text-muted">
                      {formatMoney(group.contributionAmount)}{' '}
                      {FREQUENCY_LABELS[group.frequency].per} · {group.memberCount} pessoas ·
                      pagaste {paidCount} de {group.memberCount}
                    </span>
                    <span className="text-sm font-medium">
                      {myRound
                        ? summary.received > 0
                          ? `Já recebeste ${formatMoney(summary.received)}.`
                          : `Recebes ${formatMoney(payout)} na ${myRound.number}.ª volta — ${formatDayLabel(myRound.date, today)}.`
                        : 'Ainda não sabes a tua vez.'}
                    </span>
                    {overdueCount > 0 ? (
                      <span className="flex items-center gap-1 text-sm font-medium text-danger">
                        <TriangleAlert aria-hidden="true" size={16} />
                        {overdueCount === 1
                          ? '1 quota atrasada'
                          : `${overdueCount} quotas atrasadas`}
                      </span>
                    ) : nextDue ? (
                      <span className="text-sm text-muted">
                        Próxima quota: {formatDayLabel(nextDue.date, today)}
                      </span>
                    ) : null}
                  </button>
                  {open ? (
                    <GroupDetail
                      summary={summary}
                      accounts={accounts}
                      balances={balances}
                      today={today}
                      context={context}
                      onDone={done}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : null}

        {adding ? (
          <NewXitiqueForm
            today={today}
            context={context}
            onCancel={() => setAdding(false)}
            onSaved={done}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" size={20} />
            Novo grupo de Xitique
          </button>
        )}
      </div>
    </>
  )
}
