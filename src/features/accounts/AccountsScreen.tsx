import { ArrowLeftRight, Landmark, Plus, Smartphone, Wallet, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { calculateAccountBalances } from '../../domain/budget/calculateBudget'
import { formatMoney } from '../../domain/money'
import type { AccountType } from '../../domain/models/account'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { screenTip } from '../../domain/evi/guideEngine'
import { EviCard } from '../evi/EviCard'
import { ExplainToggle } from '../evi/ExplainToggle'
import { useEvi } from '../evi/useEvi'
import { useLedger } from '../transactions/useLedger'
import { AddAccountForm } from './AddAccountForm'
import { AdjustBalanceForm } from './AdjustBalanceForm'
import { RenameAccountForm } from './RenameAccountForm'

const ACCOUNT_ICONS: Record<AccountType, LucideIcon> = {
  cash: Wallet,
  mpesa: Smartphone,
  emola: Smartphone,
  mkesh: Smartphone,
  bank: Landmark,
  other: Wallet,
}

/** Contas (RF04, UX_FLOWS — Contas): quanto tenho e onde está o dinheiro. */
export function AccountsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const evi = useEvi(context)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir as contas"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') {
    return <ScreenHeader title="Contas" />
  }

  const { ledger } = state
  const tip = evi.visible(screenTip('accounts', ledger, evi.state))
  const balances = calculateAccountBalances(ledger.snapshot)
  const accounts = ledger.accounts.filter((account) => account.status === 'active')
  const total = accounts.reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0)

  return (
    <>
      <ScreenHeader
        title="Contas"
        description="Onde está o teu dinheiro."
        help={
          <ExplainToggle
            concept="accountsVsBudgets"
            label="Qual é a diferença entre Contas e Orçamentos?"
          />
        }
      />
      {tip ? (
        <div className="mb-4">
          <EviCard message={tip} onDismiss={evi.dismiss} />
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        <section
          aria-label="Total nas contas"
          className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4.5"
        >
          <span className="text-sm font-medium text-muted">Tens no total</span>
          <span className="text-3xl font-bold">{formatMoney(total)}</span>
        </section>

        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
          {accounts.map((account) => {
            const Icon = ACCOUNT_ICONS[account.type]
            const balance = balances.get(account.id) ?? 0
            return (
              <li key={account.id}>
                <button
                  type="button"
                  aria-expanded={openId === account.id}
                  onClick={() => {
                    setOpenId(openId === account.id ? null : account.id)
                    setRenaming(false)
                  }}
                  className="flex w-full items-center gap-3 rounded-xl py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Icon aria-hidden="true" size={20} className="text-primary" />
                  </span>
                  <span className="grow font-semibold">{account.name}</span>
                  <span className={`font-bold ${balance < 0 ? 'text-danger' : 'text-text'}`}>
                    {formatMoney(balance)}
                  </span>
                </button>
                {openId === account.id ? (
                  <div>
                    {renaming ? (
                      <RenameAccountForm
                        account={account}
                        context={context}
                        onCancel={() => setRenaming(false)}
                        onSaved={() => {
                          setOpenId(null)
                          setRenaming(false)
                          reload()
                        }}
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setRenaming(true)}
                          className="mb-2 min-h-11 rounded-xl border border-border bg-background/40 px-4 font-semibold text-primary"
                        >
                          Alterar nome
                        </button>
                        <AdjustBalanceForm
                          account={account}
                          balance={balance}
                          context={context}
                          onCancel={() => setOpenId(null)}
                          onSaved={() => {
                            setOpenId(null)
                            reload()
                          }}
                        />
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>

        {adding ? (
          <AddAccountForm
            context={context}
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false)
              reload()
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" size={20} />
            Adicionar conta
          </button>
        )}

        {accounts.length >= 2 && !adding ? (
          <Link
            to="/adicionar?tipo=transferencia"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeftRight aria-hidden="true" size={20} />
            Transferir entre contas
          </Link>
        ) : null}
      </div>
    </>
  )
}
