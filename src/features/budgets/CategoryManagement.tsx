import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { Centavos } from '../../domain/money'
import type { Category, CategoryGroup } from '../../domain/models/category'
import {
  archiveCategory,
  createCategory,
  renameCategory,
} from '../../domain/services/categoryService'
import type { ServiceContext } from '../../domain/services/context'

const INPUT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'

interface CategorySettingsProps {
  category: Category
  available: Centavos
  context: ServiceContext
  onSaved: () => void
}

/** Mudar o nome ou arquivar uma categoria — escondido atrás de um botão discreto. */
export function CategorySettings({ category, available, context, onSaved }: CategorySettingsProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(category.name)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = `nome-${category.id}`

  const run = async (operation: () => Promise<unknown>) => {
    setSaving(true)
    setError(null)
    try {
      await operation()
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 min-h-11 text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
      >
        Mudar nome ou arquivar
      </button>
    )
  }

  return (
    <div data-hide-add-button className="mt-2 flex flex-col gap-3 rounded-xl bg-background p-3">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void run(() => renameCategory(category.id, name, context))
        }}
        className="flex flex-col gap-1.5"
      >
        <label htmlFor={inputId} className="text-sm font-semibold">
          Nome da categoria
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="text"
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${INPUT_CLASS} min-w-0 grow`}
          />
          <div className="w-28 shrink-0">
            <Button
              type="submit"
              disabled={saving || name.trim() === '' || name.trim() === category.name}
            >
              Guardar
            </Button>
          </div>
        </div>
      </form>

      {available !== 0 ? (
        <p className="text-sm text-muted">
          Para arquivar, a categoria tem de ficar a 0 MT: tira o dinheiro ou cobre o valor em
          falta.
        </p>
      ) : confirming ? (
        <div role="alertdialog" aria-label="Arquivar categoria" className="flex flex-col gap-2">
          <p className="text-sm">
            Arquivar {category.name}? Deixa de aparecer nos Orçamentos e no registo de despesas. Os
            movimentos antigos continuam no histórico.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="text" onClick={() => setConfirming(false)}>
              Não arquivar
            </Button>
            <Button
              variant="danger"
              disabled={saving}
              onClick={() => void run(() => archiveCategory(category.id, context))}
            >
              Sim, arquivar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="dangerText" onClick={() => setConfirming(true)}>
          Arquivar categoria
        </Button>
      )}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

interface NewCategoryFormProps {
  group: CategoryGroup
  context: ServiceContext
  onSaved: () => void
}

/** Nova categoria dentro de um grupo. Começa sem dinheiro; depois usa-se "Dar". */
export function NewCategoryForm({ group, context, onSaved }: NewCategoryFormProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = `nova-categoria-${group.id}`

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await createCategory({ groupId: group.id, name, icon: '', type: 'expense' }, context)
      setName('')
      setOpen(false)
      setSaving(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-12 w-full items-center gap-2 py-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Plus aria-hidden="true" size={18} />
        Nova categoria em {group.name}
      </button>
    )
  }

  return (
    <form
      noValidate
      data-hide-add-button
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-2 border-t border-border py-3"
    >
      <label htmlFor={inputId} className="text-sm font-semibold">
        Nome da nova categoria
      </label>
      <input
        id={inputId}
        type="text"
        autoComplete="off"
        autoFocus
        placeholder="Ex.: Propinas"
        value={name}
        onChange={(event) => setName(event.target.value)}
        className={INPUT_CLASS}
      />
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || name.trim() === ''}>
          Criar categoria
        </Button>
      </div>
    </form>
  )
}
