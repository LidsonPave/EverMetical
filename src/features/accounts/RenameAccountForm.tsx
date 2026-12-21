import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { Account } from '../../domain/models/account'
import { renameAccount } from '../../domain/services/accountService'
import type { ServiceContext } from '../../domain/services/context'

/** Só muda o nome da conta; movimentos, saldos e histórico mantêm-se iguais. */
export function RenameAccountForm({
  account,
  context,
  onCancel,
  onSaved,
}: {
  account: Account
  context: ServiceContext
  onCancel: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(account.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = name.trim() !== '' && name.trim() !== account.name && name.length <= 70

  async function save() {
    if (!changed || saving) return
    setSaving(true)
    setError(null)
    try {
      await renameAccount(account.id, name, context)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar o nome.')
      setSaving(false)
    }
  }

  return (
    <form
      aria-label={`Alterar nome de ${account.name}`}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-3 border-t border-border pb-3.5 pt-3"
    >
      <label htmlFor={`nome-conta-${account.id}`} className="font-semibold">
        Nome da conta
      </label>
      <input
        id={`nome-conta-${account.id}`}
        type="text"
        autoComplete="off"
        maxLength={70}
        value={name}
        onChange={(event) => setName(event.target.value)}
        className="h-12 rounded-xl border border-border bg-background/40 px-3 text-base text-text focus:border-primary focus:outline-2 focus:outline-primary"
      />
      <p className="text-sm text-muted">Só muda o nome. O saldo e os movimentos ficam iguais.</p>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!changed || saving}>
          {saving ? 'A guardar…' : 'Guardar nome'}
        </Button>
      </div>
    </form>
  )
}
