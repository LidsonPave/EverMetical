import { Button } from '../../components/ui/Button'
import type { AccountType } from '../../domain/models/account'
import { formatMoney, parseMoneyInput } from '../../domain/money'
import { ONBOARDING_ACCOUNTS } from './onboardingAccounts'
import { StepLayout } from './StepLayout'

interface MoneyStepProps {
  amounts: Partial<Record<AccountType, string>>
  onChange: (type: AccountType, value: string) => void
  onBack: () => void
  onNext: () => void
}

export function MoneyStep({ amounts, onChange, onBack, onNext }: MoneyStepProps) {
  let total = 0
  let invalid = false
  for (const account of ONBOARDING_ACCOUNTS) {
    const text = amounts[account.type] ?? ''
    if (text.trim() === '') continue
    const value = parseMoneyInput(text)
    if (value === null) invalid = true
    else total += value
  }

  return (
    <StepLayout
      label="Passo 2 de 4"
      progress={0.5}
      title="Quanto dinheiro tens agora?"
      description="Conta só o dinheiro que já tens. O salário que ainda não chegou entra quando chegar."
      onBack={onBack}
      footer={
        <Button onClick={onNext} disabled={invalid}>
          Continuar
        </Button>
      }
    >
      {ONBOARDING_ACCOUNTS.map(({ type, name, hint, icon: Icon }) => {
        const text = amounts[type] ?? ''
        const wrong = text.trim() !== '' && parseMoneyInput(text) === null
        return (
          <div
            key={type}
            className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3"
          >
            <Icon aria-hidden="true" size={24} className="shrink-0 text-primary" />
            <label htmlFor={`conta-${type}`} className="grow font-semibold">
              {name}
              {hint ? <span className="block text-sm font-normal text-muted">{hint}</span> : null}
            </label>
            <input
              id={`conta-${type}`}
              type="text"
              inputMode="decimal"
              placeholder="0 MT"
              value={text}
              aria-invalid={wrong}
              aria-describedby={wrong ? `erro-${type}` : undefined}
              onChange={(event) => onChange(type, event.target.value)}
              className="h-12 w-32 rounded-xl border border-border px-3 text-right text-lg font-semibold focus:border-primary focus:outline-none aria-[invalid=true]:border-danger"
            />
            {wrong ? (
              <span id={`erro-${type}`} className="sr-only">
                Valor inválido
              </span>
            ) : null}
          </div>
        )
      })}

      {invalid ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Escreve só números, por exemplo 2 000 ou 150,50.
        </p>
      ) : null}

      <div className="flex items-baseline justify-between rounded-2xl bg-primary/10 p-4">
        <span className="font-semibold">Total</span>
        <span className="text-2xl font-bold">{formatMoney(total)}</span>
      </div>
      <p className="text-sm leading-relaxed text-muted">
        Não precisas de registar gastos antigos. Começamos a partir de hoje.
      </p>
    </StepLayout>
  )
}
