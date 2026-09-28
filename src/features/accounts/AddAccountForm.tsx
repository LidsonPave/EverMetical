import { Info } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { parseMoneyInput } from '../../domain/money'
import type { AccountType } from '../../domain/models/account'
import { createAccount } from '../../domain/services/accountService'
import type { ServiceContext } from '../../domain/services/context'

/** Tipos de conta (RF04) com o nome proposto. */
const ACCOUNT_TYPES: readonly { type: AccountType; label: string; name: string }[] = [
  { type: 'cash', label: 'Dinheiro vivo', name: 'Carteira' },
  { type: 'mpesa', label: 'M-Pesa', name: 'M-Pesa' },
  { type: 'emola', label: 'e-Mola', name: 'e-Mola' },
  { type: 'mkesh', label: 'mKesh', name: 'mKesh' },
  { type: 'bank', label: 'Banco', name: 'Banco' },
  { type: 'other', label: 'Outra', name: '' },
]

interface AddAccountFormProps {
  context: ServiceContext
  onCancel: () => void
  onSaved: () => void
}

/** Nova conta: tipo, nome e quanto tem agora (o saldo entra no Por distribuir — RO-10). */
export function AddAccountForm({ context, onCancel, onSaved }: AddAccountFormProps) {
  const [type, setType] = useState<AccountType | null>(null)
  const [name, setName] = useState('')
  const [balanceText, setBalanceText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const balance = balanceText.trim() === '' ? 0 : parseMoneyInput(balanceText)
  const ready = type !== null && name.trim() !== '' && balance !== null

  const chooseType = (next: (typeof ACCOUNT_TYPES)[number]) => {
    setType(next.type)
    setName(next.name)
  }

  const save = async () => {
    if (type === null || balance === null || name.trim() === '') return
    setSaving(true)
    setError(null)
    try {
      await createAccount({ name, type, openingBalance: balance }, context)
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
      aria-label="Nova conta"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="text-lg font-bold">Nova conta</h2>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">Que tipo de conta é?</legend>
        <div className="flex flex-wrap gap-2">
          {ACCOUNT_TYPES.map((option) => (
            <Chip
              key={option.type}
              selected={type === option.type}
              onClick={() => chooseType(option)}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      {type !== null ? (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="conta-nome" className="font-semibold">
              Nome
            </label>
            <input
              id="conta-nome"
              type="text"
              autoComplete="off"
              placeholder="Ex.: Conta do BCI"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="conta-saldo" className="font-semibold">
              Quanto tens agora nesta conta?
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
              <input
                id="conta-saldo"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={balanceText}
                aria-invalid={balance === null}
                onChange={(event) => setBalanceText(event.target.value)}
                className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
              />
              <span className="font-semibold text-muted">MT</span>
            </div>
            {balance === null ? (
              <p role="alert" className="text-sm font-medium text-danger">
                Escreve só números, por exemplo 2 000 ou 150,50.
              </p>
            ) : (
              <p className="flex gap-2 text-sm text-muted">
                <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
                <span>Este dinheiro entra no Por distribuir. Depois dás-lhe uma missão.</span>
              </p>
            )}
          </div>
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!ready || saving}>
          {saving ? 'A guardar…' : 'Criar conta'}
        </Button>
      </div>
    </form>
  )
}
