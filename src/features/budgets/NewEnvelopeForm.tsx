import { Plus, X } from 'lucide-react'
import { EnvelopeIconPicker } from './EnvelopeIconPicker'
import { suggestEnvelopeIcon } from './envelopeIcons'
import { useState } from 'react'
import { addMonths, type Month } from '../../domain/dates'
import { formatMoneyInput, parseMoneyInput } from '../../domain/money'
import type { CategoryGroup } from '../../domain/models/category'
import {
  createCategory,
  createGroupWithCategory,
  setCategoryTarget,
  type CategoryTargetInput,
} from '../../domain/services/categoryService'
import type { ServiceContext } from '../../domain/services/context'

interface NewEnvelopeFormProps {
  groups: readonly CategoryGroup[]
  month: Month
  context: ServiceContext
  mode: 'envelope' | 'goal'
  /** ID do envelope criado, para abrir imediatamente a opção de reservar dinheiro. */
  onSaved: (createdId?: string) => void
}

/** Um único caminho para criar envelopes e metas sem obrigar a percorrer todos os grupos. */
export function NewEnvelopeForm({ groups, month, context, mode, onSaved }: NewEnvelopeFormProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('')
  const [groupId, setGroupId] = useState(
    groups.find((group) => group.status === 'active')?.id ?? '__new__',
  )
  const [groupName, setGroupName] = useState('Essenciais')
  const [targetKind, setTargetKind] = useState<'monthly' | 'by_date'>(
    mode === 'goal' ? 'by_date' : 'monthly',
  )
  const [hasTarget, setHasTarget] = useState(mode === 'goal')
  const [targetText, setTargetText] = useState('')
  const [targetMonth, setTargetMonth] = useState(addMonths(month, 3))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const activeGroups = groups.filter((group) => group.status === 'active')
  const effectiveGroupId =
    groupId === '__new__' || activeGroups.some((group) => group.id === groupId)
      ? groupId
      : (activeGroups[0]?.id ?? '__new__')
  const amount = parseMoneyInput(targetText)
  const targetIsValid = !hasTarget || (amount !== null && amount > 0)
  const valid =
    name.trim().length > 0 &&
    (effectiveGroupId !== '__new__' || groupName.trim().length > 0) &&
    targetIsValid
  const months = Array.from({ length: 24 }, (_, index) => addMonths(month, index))

  const close = () => {
    setOpen(false)
    setError(null)
    setName('')
    setIcon('')
    setGroupName('Essenciais')
    setTargetText('')
  }

  const create = async () => {
    if (!valid || busy) return
    setBusy(true)
    setError(null)
    let createdId: string | null = null
    const selectedIcon = icon || suggestEnvelopeIcon(name, mode === 'goal')
    try {
      if (effectiveGroupId === '__new__') {
        const result = await createGroupWithCategory(
          { groupName, categoryName: name, icon: selectedIcon },
          context,
        )
        createdId = result.category.id
        setGroupId(result.group.id)
      } else {
        const category = await createCategory(
          { groupId: effectiveGroupId, name, type: 'expense', icon: selectedIcon },
          context,
        )
        createdId = category.id
      }
      if (hasTarget && amount !== null && createdId) {
        const target: CategoryTargetInput =
          targetKind === 'monthly'
            ? { type: 'monthly', amount }
            : { type: 'by_date', amount, month: targetMonth }
        await setCategoryTarget(createdId, target, context)
      }
      close()
      onSaved(createdId ?? undefined)
    } catch (caught) {
      setError(
        createdId
          ? 'O envelope foi criado, mas não foi possível guardar a meta. Abre o envelope para defini-la.'
          : caught instanceof Error
            ? caught.message
            : 'Não foi possível criar o envelope.',
      )
      if (createdId) onSaved(createdId)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={open ? 'rounded-2xl border border-border bg-surface p-3' : ''}>
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setHasTarget(mode === 'goal')
            setTargetKind(mode === 'goal' ? 'by_date' : 'monthly')
            setOpen(true)
          }}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Plus aria-hidden="true" size={18} />
          {mode === 'goal' ? 'Nova meta' : 'Novo envelope'}
        </button>
      ) : (
        <form
          data-hide-add-button
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void create()
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">
              {mode === 'goal' ? 'Criar meta' : 'Criar envelope'}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Fechar formulário"
              className="rounded-lg p-2 text-muted"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Nome do {mode === 'goal' ? 'objectivo' : 'envelope'}
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={mode === 'goal' ? 'Ex.: Comprar computador' : 'Ex.: Alimentação'}
              maxLength={70}
              className="h-11 rounded-xl border border-border bg-background px-3 text-base text-text focus:border-primary focus:outline-none"
            />
          </label>
          <EnvelopeIconPicker name={name} value={icon} onChange={setIcon} goal={mode === 'goal'} />
          <details className="rounded-xl border border-border px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium text-muted">
              Grupo:{' '}
              {effectiveGroupId === '__new__'
                ? groupName || 'Essenciais'
                : (activeGroups.find((group) => group.id === effectiveGroupId)?.name ??
                  'Essenciais')}{' '}
              (alterar)
            </summary>
            <label className="mt-2 flex flex-col gap-1 text-sm font-medium">
              Escolher grupo
              <select
                value={effectiveGroupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="h-11 rounded-xl border border-border bg-background px-3 text-base focus:border-primary focus:outline-none"
              >
                {activeGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
                <option value="__new__">+ Criar novo grupo</option>
              </select>
            </label>
            {effectiveGroupId === '__new__' ? (
              <label className="flex flex-col gap-1 text-sm font-medium">
                Nome do grupo
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Ex.: Poupança"
                  className="h-11 rounded-xl border border-border bg-background px-3 text-base focus:border-primary focus:outline-none"
                />
              </label>
            ) : null}
          </details>
          {mode === 'envelope' ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={hasTarget}
                onChange={(e) => setHasTarget(e.target.checked)}
                className="size-4 accent-primary"
              />
              Também definir uma meta (opcional)
            </label>
          ) : null}
          {hasTarget ? (
            <div className="flex flex-col gap-2 rounded-xl bg-background p-3">
              <label className="text-sm font-medium" htmlFor="new-envelope-target-kind">
                Tipo de meta
              </label>
              <select
                id="new-envelope-target-kind"
                value={targetKind}
                onChange={(e) => setTargetKind(e.target.value as 'monthly' | 'by_date')}
                className="h-11 rounded-xl border border-border bg-surface px-3 text-base"
              >
                <option value="monthly">Reservar um valor por mês</option>
                <option value="by_date">Juntar um valor até uma data</option>
              </select>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {targetKind === 'monthly' ? 'Valor mensal' : 'Valor pretendido'}
                <input
                  type="text"
                  inputMode="decimal"
                  value={targetText}
                  onChange={(e) => setTargetText(e.target.value)}
                  placeholder="0,00"
                  className="h-11 rounded-xl border border-border bg-surface px-3 text-base"
                />
              </label>
              {targetKind === 'by_date' ? (
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Até quando?
                  <select
                    value={targetMonth}
                    onChange={(e) => setTargetMonth(e.target.value)}
                    className="h-11 rounded-xl border border-border bg-surface px-3 text-base"
                  >
                    {months.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {targetText && amount !== null && amount > 0 ? (
                <span className="text-caption text-muted">
                  Objectivo: {formatMoneyInput(amount)} MT
                </span>
              ) : null}
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={!valid || busy}
            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
          >
            {busy ? 'A guardar…' : mode === 'goal' ? 'Criar meta' : 'Criar envelope'}
          </button>
        </form>
      )}
    </section>
  )
}
