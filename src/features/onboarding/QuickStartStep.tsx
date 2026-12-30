import { useState } from 'react'
import {
  Landmark,
  Smartphone,
  Wallet,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import type { AccountType } from '../../domain/models/account'
import { parseMoneyInput } from '../../domain/money'
import { Button } from '../../components/ui/Button'

const choices: { type: AccountType; name: string; icon: LucideIcon }[] = [
  { type: 'cash', name: 'Dinheiro físico', icon: Wallet },
  { type: 'mpesa', name: 'M-Pesa', icon: Smartphone },
  { type: 'emola', name: 'e-Mola', icon: Smartphone },
  { type: 'bank', name: 'Banco', icon: Landmark },
]

export interface QuickStartInput {
  name: string
  accountType: AccountType
  accountName: string
  amount: number
}

/** Apenas os dados necessários para começar, sem obrigações de orçamento. */
export function QuickStartStep({
  onBack,
  onAdvanced,
  onFinish,
  saving,
  error,
}: {
  onBack: () => void
  /** Atalho para a configuração detalhada (quando as boas-vindas já foram vistas). */
  onAdvanced?: () => void
  onFinish: (input: QuickStartInput) => void
  saving: boolean
  error: string | null
}) {
  const [name, setName] = useState('')
  const [accountType, setAccountType] = useState<AccountType>('cash')
  const [amountText, setAmountText] = useState('')
  const amount = amountText.trim() ? parseMoneyInput(amountText) : 0
  const invalid = amount === null || amount < 0
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-5 px-5 pt-7 pb-8">
      <button
        type="button"
        onClick={onBack}
        className="flex min-h-11 items-center gap-2 self-start font-semibold text-muted"
      >
        <ArrowLeft size={19} aria-hidden="true" /> Voltar
      </button>
      <header className="space-y-2">
        <span className="text-sm font-semibold text-primary">Preparação rápida</span>
        <h1 className="text-3xl font-bold tracking-tight">Vamos começar pelo básico.</h1>
        <p className="text-muted">
          Escolhe onde guardas o teu dinheiro. Depois podes adicionar outras contas, categorias e
          metas.
        </p>
      </header>
      <div className="space-y-2">
        <label htmlFor="nome-rapido" className="font-semibold">
          Como te chamas? <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id="nome-rapido"
          type="text"
          autoComplete="given-name"
          placeholder="O teu primeiro nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          className="h-13 w-full rounded-2xl border border-border bg-surface px-4 text-base focus:border-primary focus:outline-none"
        />
      </div>
      <fieldset className="space-y-3">
        <legend className="font-semibold">Onde guardas o dinheiro?</legend>
        <div className="grid grid-cols-2 gap-2">
          {choices.map(({ type, name, icon: Icon }) => (
            <button
              type="button"
              key={type}
              aria-pressed={accountType === type}
              onClick={() => setAccountType(type)}
              className={`flex min-h-20 flex-col items-start justify-center gap-2 rounded-2xl border p-3 text-left font-semibold transition-colors ${accountType === type ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface'}`}
            >
              <Icon size={22} aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <label htmlFor="saldo-rapido" className="font-semibold">
          Quanto tens agora? <span className="font-normal text-muted">(opcional)</span>
        </label>
        <div className="flex items-center rounded-2xl border border-border bg-surface px-4 focus-within:border-primary">
          <input
            id="saldo-rapido"
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            aria-invalid={invalid}
            className="h-14 min-w-0 flex-1 bg-transparent text-2xl font-bold outline-none"
          />
          <span className="font-semibold text-muted">MT</span>
        </div>
        <p className="text-sm text-muted">
          Podes deixar a zero e começar a registar os teus movimentos.
        </p>
        {invalid ? (
          <p role="alert" className="text-sm text-danger">
            Introduz um valor válido, igual ou superior a zero.
          </p>
        ) : null}
      </div>
      <div className="mt-auto space-y-3 pt-4">
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button
          disabled={invalid || saving}
          onClick={() => {
            const account = choices.find((item) => item.type === accountType)
            if (account && amount !== null)
              onFinish({ name: name.trim(), accountType, accountName: account.name, amount })
          }}
        >
          {saving ? 'A preparar…' : 'Entrar no EverMetical'}{' '}
          <ArrowRight aria-hidden="true" size={18} />
        </Button>
        {onAdvanced ? (
          <Button variant="text" onClick={onAdvanced} disabled={saving}>
            Configuração detalhada
          </Button>
        ) : null}
        <p className="flex items-start gap-2 text-sm text-muted">
          <ShieldCheck aria-hidden="true" size={17} className="mt-0.5 shrink-0" /> O orçamento
          começa neste dispositivo. Depois, em Configurações, podes activar «Guardar os meus dados»
          para o proteger online.
        </p>
      </div>
    </div>
  )
}
