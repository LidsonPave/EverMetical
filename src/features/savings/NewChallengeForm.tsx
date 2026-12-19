import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { isLocalDate, type LocalDate } from '../../domain/dates'
import type { ServiceContext } from '../../domain/services/context'
import { createChallenge } from '../../domain/services/savingsService'
import { INPUT_CLASS } from './format'
import { emptyPlanDraft, readPlan, type PlanDraft } from './plan'
import { PlanFields } from './PlanFields'

interface NewChallengeFormProps {
  today: LocalDate
  context: ServiceContext
  onCancel: () => void
  /** Recebe o id do desafio criado. */
  onSaved: (id: string) => void
}

/** Criar um desafio. Não mexe em dinheiro: só o primeiro depósito o faz. */
export function NewChallengeForm({ today, context, onCancel, onSaved }: NewChallengeFormProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [draft, setDraft] = useState<PlanDraft>(emptyPlanDraft)
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const result = readPlan(draft)
  const missing: string[] = []
  if (name.trim() === '') missing.push('o nome')
  if (!result.ok) missing.push('a meta e os quadrados')
  if (!isLocalDate(startDate)) missing.push('a data de início')

  const save = async () => {
    if (!result.ok || missing.length > 0) return
    setSaving(true)
    setError(null)
    try {
      const challenge = await createChallenge(
        {
          ...result.plan,
          name,
          description,
          startDate,
          ...(endDate ? { expectedEndDate: endDate } : {}),
        },
        context,
      )
      onSaved(challenge.id)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  return (
    <form
      noValidate
      data-hide-add-button
      aria-label="Novo desafio"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="text-lg font-bold">Novo desafio</h2>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="desafio-nome" className="text-sm font-semibold">
          Nome do desafio
        </label>
        <input
          id="desafio-nome"
          type="text"
          autoComplete="off"
          autoFocus
          maxLength={60}
          placeholder="Ex.: Fundo para a moto"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="desafio-descricao" className="text-sm font-semibold">
          Descrição <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id="desafio-descricao"
          type="text"
          autoComplete="off"
          maxLength={300}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <PlanFields idPrefix="novo" draft={draft} onChange={setDraft} />

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="desafio-inicio" className="text-sm font-semibold">
            Início
          </label>
          <input
            id="desafio-inicio"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="desafio-fim" className="text-sm font-semibold">
            Previsto acabar <span className="font-normal text-muted">(opcional)</span>
          </label>
          <input
            id="desafio-fim"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {result.ok === false && result.message ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {result.message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {missing.length > 0 ? (
        <p className="text-sm text-muted">Falta: {missing.join(', ')}.</p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={missing.length > 0 || saving}>
          Criar desafio
        </Button>
      </div>
    </form>
  )
}
