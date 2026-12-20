import { formatMoney, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import { Chip } from './Chip'

interface AccountPickerProps {
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  value: string | null
  onChange: (id: string) => void
  legend: string
}

/** Escolher uma conta, com o saldo de cada uma ao lado do nome. */
export function AccountPicker({ accounts, balances, value, onChange, legend }: AccountPickerProps) {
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
