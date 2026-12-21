import { Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { addMonths, formatMonthLabel, formatMonthName, type Month } from '../../domain/dates'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Category, CategoryGroup } from '../../domain/models/category'
import {
  archiveCategory,
  createCategory,
  createGroupWithCategory,
  renameCategory,
  setCategoryIcon,
  setCategoryTarget,
  type CategoryTargetInput,
} from '../../domain/services/categoryService'
import type { ServiceContext } from '../../domain/services/context'
import { ExplainToggle } from '../evi/ExplainToggle'
import { EnvelopeIconPicker } from './EnvelopeIconPicker'
import { suggestEnvelopeIcon } from './envelopeIcons'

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
  const [icon, setIcon] = useState(
    category.icon || suggestEnvelopeIcon(category.name, !!category.targetAmount),
  )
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
        Mudar nome, ícone ou arquivar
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

      <div className="flex flex-col gap-2">
        <EnvelopeIconPicker
          name={name}
          value={icon}
          onChange={setIcon}
          goal={!!category.targetAmount}
        />
        {icon !== category.icon ? (
          <Button
            disabled={saving}
            onClick={() => void run(() => setCategoryIcon(category.id, icon, context))}
          >
            Guardar ícone
          </Button>
        ) : null}
      </div>

      {available !== 0 ? (
        <p className="text-sm text-muted">
          Para arquivar, a categoria tem de ficar a 0 MT: tira o dinheiro ou cobre o valor em falta.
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
  const [icon, setIcon] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = `nova-categoria-${group.id}`

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await createCategory(
        { groupId: group.id, name, icon: icon || suggestEnvelopeIcon(name), type: 'expense' },
        context,
      )
      setName('')
      setIcon('')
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
      <EnvelopeIconPicker name={name} value={icon} onChange={setIcon} />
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

interface TargetEditorProps {
  category: Category
  /** Mês actual ('AAAA-MM'). */
  month: Month
  /** Quanto falta distribuir este mês para a meta (0 = cumprida). */
  needed: Centavos
  /** Quanto a meta pede por mês (só é mostrado nas metas até uma data). */
  perMonth: Centavos | null
  /** A meta já está atingida (tudo junto, ou o mês cumprido na meta mensal). */
  complete: boolean
  context: ServiceContext
  onSaved: () => void
}

/** Texto curto da meta: "1 500 MT por mês" ou "6 000 MT até Janeiro de 2027". */
function targetLabel(category: Category): string | null {
  if (category.targetAmount === undefined) return null
  if (category.targetType === 'by_date' && category.targetMonth) {
    return `${formatMoney(category.targetAmount)} até ${formatMonthLabel(category.targetMonth)}`
  }
  return `${formatMoney(category.targetAmount)} por mês`
}

/** Definir, mudar ou remover a meta da categoria (D22 §6). */
export function TargetEditor({
  category,
  month,
  needed,
  perMonth,
  complete,
  context,
  onSaved,
}: TargetEditorProps) {
  const label = targetLabel(category)
  const [editing, setEditing] = useState(false)
  const [type, setType] = useState<'monthly' | 'by_date'>(category.targetType ?? 'monthly')
  const [amountText, setAmountText] = useState(
    category.targetAmount === undefined ? '' : formatMoneyInput(category.targetAmount),
  )
  const [targetMonth, setTargetMonth] = useState(category.targetMonth ?? addMonths(month, 3))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = amountText.trim() === '' ? null : parseMoneyInput(amountText)
  const valid = amount !== null && amount > 0
  const months = Array.from({ length: 36 }, (_, index) => addMonths(month, index))
  const amountId = `meta-valor-${category.id}`
  const monthId = `meta-mes-${category.id}`

  const run = async (target: CategoryTargetInput | null) => {
    setSaving(true)
    setError(null)
    try {
      await setCategoryTarget(category.id, target, context)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  if (!editing) {
    return (
      <div className="mt-2 flex items-center gap-2 rounded-xl bg-background p-3">
        <Target aria-hidden="true" size={18} className="shrink-0 text-primary" />
        <span className="grow text-sm">
          {label ? (
            <>
              <span className="font-semibold">Meta: {label}</span>
              {category.targetType === 'by_date' && perMonth !== null && !complete ? (
                <span className="block">Precisa de {formatMoney(perMonth)} por mês.</span>
              ) : null}
              <span className="block text-muted">
                {category.targetType === 'by_date' && complete
                  ? 'Meta atingida: já juntaste tudo.'
                  : needed > 0
                    ? `Em ${formatMonthName(month)} falta reservar ${formatMoney(needed)}.`
                    : category.targetType === 'by_date'
                      ? `Em ${formatMonthName(month)} estás em dia com a meta.`
                      : `Em ${formatMonthName(month)} já está cumprida.`}
              </span>
            </>
          ) : (
            <span className="text-muted">
              Sem meta. Uma meta diz quanto esta categoria precisa.
            </span>
          )}
          <ExplainToggle concept="target" label="O que é uma meta?" />
        </span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-11 shrink-0 px-1 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          {label ? 'Mudar meta' : 'Definir meta'}
        </button>
      </div>
    )
  }

  return (
    <form
      noValidate
      data-hide-add-button
      aria-label="Meta"
      onSubmit={(event) => {
        event.preventDefault()
        if (amount === null || !valid) return
        void run(
          type === 'monthly'
            ? { type: 'monthly', amount }
            : { type: 'by_date', amount, month: targetMonth },
        )
      }}
      className="mt-2 flex flex-col gap-3 rounded-xl bg-background p-3"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Que tipo de meta?</legend>
        <div className="flex flex-wrap gap-2">
          <Chip selected={type === 'monthly'} onClick={() => setType('monthly')}>
            Todos os meses
          </Chip>
          <Chip selected={type === 'by_date'} onClick={() => setType('by_date')}>
            Juntar até uma data
          </Chip>
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={amountId} className="text-sm font-semibold">
          {type === 'monthly' ? 'Quanto precisa por mês?' : 'Quanto queres juntar?'}
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
          <input
            id={amountId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={amountText}
            aria-invalid={amountText.trim() !== '' && !valid}
            onChange={(event) => setAmountText(event.target.value)}
            className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
          />
          <span className="font-semibold text-muted">MT</span>
        </div>
      </div>

      {type === 'by_date' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={monthId} className="text-sm font-semibold">
            Até quando?
          </label>
          <select
            id={monthId}
            value={targetMonth}
            onChange={(event) => setTargetMonth(event.target.value)}
            className={INPUT_CLASS}
          >
            {months.map((option) => (
              <option key={option} value={option}>
                {formatMonthLabel(option)}
              </option>
            ))}
          </select>
          <p className="text-sm text-muted">
            A app divide o que falta pelos meses até lá e diz quanto dar em cada mês.
          </p>
        </div>
      ) : null}

      {amountText.trim() !== '' && !valid ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Escreve um valor maior do que zero, por exemplo 500 ou 150,50.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || saving}>
          Guardar meta
        </Button>
      </div>
      {label ? (
        <Button variant="dangerText" disabled={saving} onClick={() => void run(null)}>
          Remover meta
        </Button>
      ) : null}
    </form>
  )
}

interface NewGroupFormProps {
  context: ServiceContext
  onSaved: () => void
}

/** Novo grupo com a primeira categoria (ex.: Poupança → Viagem). */
export function NewGroupForm({ context, onSaved }: NewGroupFormProps) {
  const [open, setOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await createGroupWithCategory({ groupName, categoryName }, context)
      setGroupName('')
      setCategoryName('')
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
        className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Plus aria-hidden="true" size={20} />
        Novo grupo
      </button>
    )
  }

  return (
    <form
      noValidate
      data-hide-add-button
      aria-label="Novo grupo"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="text-lg font-bold">Novo grupo</h2>
      <p className="text-sm text-muted">
        Um grupo junta categorias parecidas. Por exemplo, o grupo Poupança com a categoria Viagem.
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="novo-grupo-nome" className="text-sm font-semibold">
          Nome do grupo
        </label>
        <input
          id="novo-grupo-nome"
          type="text"
          autoComplete="off"
          autoFocus
          placeholder="Ex.: Poupança"
          value={groupName}
          onChange={(event) => setGroupName(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="novo-grupo-categoria" className="text-sm font-semibold">
          Primeira categoria do grupo
        </label>
        <input
          id="novo-grupo-categoria"
          type="text"
          autoComplete="off"
          placeholder="Ex.: Viagem"
          value={categoryName}
          onChange={(event) => setCategoryName(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={saving || groupName.trim() === '' || categoryName.trim() === ''}
        >
          Criar grupo
        </Button>
      </div>
    </form>
  )
}
