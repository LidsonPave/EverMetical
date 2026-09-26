import { Info } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { formatDayLabel, isLocalDate, type LocalDate } from '../../domain/dates'
import { formatMoney, parseMoneyInput } from '../../domain/money'
import type { XitiqueFrequency } from '../../domain/models/xitique'
import type { ServiceContext } from '../../domain/services/context'
import { createXitique } from '../../domain/services/xitiqueService'
import { payoutAmount, roundDate } from '../../domain/xitique/xitiqueSummary'

const INPUT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'

export const FREQUENCY_LABELS: Record<XitiqueFrequency, { chip: string; per: string }> = {
  weekly: { chip: 'Semanal', per: 'por semana' },
  biweekly: { chip: 'Quinzenal', per: 'de 15 em 15 dias' },
  monthly: { chip: 'Mensal', per: 'por mês' },
}

interface NewXitiqueFormProps {
  today: LocalDate
  context: ServiceContext
  onCancel: () => void
  onSaved: () => void
}

/** Criar um grupo de Xitique (D24). Não mexe em dinheiro. */
export function NewXitiqueForm({ today, context, onCancel, onSaved }: NewXitiqueFormProps) {
  const [name, setName] = useState('')
  const [quotaText, setQuotaText] = useState('')
  const [frequency, setFrequency] = useState<XitiqueFrequency>('monthly')
  const [membersText, setMembersText] = useState('')
  const [startDate, setStartDate] = useState(today)
  const [turnText, setTurnText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const quota = quotaText.trim() === '' ? null : parseMoneyInput(quotaText)
  const members = /^\d{1,2}$/.test(membersText.trim()) ? Number(membersText) : null
  const membersValid = members !== null && members >= 2 && members <= 60
  const turn = turnText === '' ? null : Number(turnText)
  const dateValid = isLocalDate(startDate)

  const missing: string[] = []
  if (name.trim() === '') missing.push('o nome')
  if (quota === null || quota === 0) missing.push('a quota')
  if (!membersValid) missing.push('quantas pessoas (2 a 60)')
  if (!dateValid) missing.push('a data da 1.ª volta')

  const preview =
    quota && membersValid && members !== null && dateValid
      ? {
          payout: payoutAmount({ contributionAmount: quota, memberCount: members }),
          turnDate:
            turn !== null && turn <= members ? roundDate(startDate, frequency, turn) : null,
        }
      : null

  const save = async () => {
    if (missing.length > 0 || quota === null || members === null) return
    setSaving(true)
    setError(null)
    try {
      await createXitique(
        {
          name,
          contributionAmount: quota,
          frequency,
          memberCount: members,
          startDate,
          myTurn: turn !== null && turn <= members ? turn : null,
        },
        context,
      )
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
      aria-label="Novo grupo de Xitique"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="text-lg font-bold">Novo grupo de Xitique</h2>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="xitique-nome" className="text-sm font-semibold">
          Nome do grupo
        </label>
        <input
          id="xitique-nome"
          type="text"
          autoComplete="off"
          autoFocus
          placeholder="Ex.: Colegas do trabalho"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="xitique-quota" className="text-sm font-semibold">
          Quanto pagas em cada volta?
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
          <input
            id="xitique-quota"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={quotaText}
            onChange={(event) => setQuotaText(event.target.value)}
            className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
          />
          <span className="font-semibold text-muted">MT</span>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">De quanto em quanto tempo?</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FREQUENCY_LABELS) as XitiqueFrequency[]).map((value) => (
            <Chip key={value} selected={frequency === value} onClick={() => setFrequency(value)}>
              {FREQUENCY_LABELS[value].chip}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="xitique-pessoas" className="text-sm font-semibold">
          Quantas pessoas? <span className="font-normal text-muted">(= número de voltas)</span>
        </label>
        <input
          id="xitique-pessoas"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Ex.: 10"
          value={membersText}
          onChange={(event) => setMembersText(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="xitique-inicio" className="text-sm font-semibold">
          Data da 1.ª volta
        </label>
        <input
          id="xitique-inicio"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      {membersValid && members !== null ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="xitique-vez" className="text-sm font-semibold">
            Qual é a tua vez de receber?
          </label>
          <select
            id="xitique-vez"
            value={turnText}
            onChange={(event) => setTurnText(event.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Ainda não sei</option>
            {Array.from({ length: members }, (_, index) => (
              <option key={index + 1} value={String(index + 1)}>
                {index + 1}.ª volta
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {preview ? (
        <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm" aria-live="polite">
          <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
          <span>
            Recebes <strong>{formatMoney(preview.payout)}</strong>
            {preview.turnDate
              ? ` na ${turn}.ª volta — ${formatDayLabel(preview.turnDate, today)}.`
              : ' quando for a tua vez.'}{' '}
            Pagas {formatMoney(quota ?? 0)} {FREQUENCY_LABELS[frequency].per}.
          </span>
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {missing.length > 0 ? (
        <p className="text-center text-sm text-muted">Falta: {missing.join(', ')}.</p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={missing.length > 0 || saving}>
          {saving ? 'A guardar…' : 'Criar grupo'}
        </Button>
      </div>
    </form>
  )
}
