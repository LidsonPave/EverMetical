import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { formatMoneyInput } from '../../domain/money'
import type { SavingsChallenge } from '../../domain/models/savings'
import type { ServiceContext } from '../../domain/services/context'
import {
  archiveChallenge,
  deleteChallenge,
  editCustomCells,
  replaceChallengePlan,
  unarchiveChallenge,
  updateChallengeDetails,
} from '../../domain/services/savingsService'
import { CustomCellsEditor } from './CustomCellsEditor'
import { INPUT_CLASS } from './format'
import { readPlan, type PlanDraft } from './plan'
import { PlanFields } from './PlanFields'
import { parseRows, type CellRow } from './rows'

interface ChallengeSettingsProps {
  challenge: SavingsChallenge
  /** Quadrados com depósito activo: o valor deles não muda. */
  paidCellIds: ReadonlySet<string>
  /** O desafio já teve depósitos (mesmo estornados): já não se pode apagar. */
  hasDeposits: boolean
  context: ServiceContext
  /** Depois de gravar: volta a ler os dados. */
  onChanged: () => void
  /** Depois de apagar: sai do desafio. */
  onDeleted: () => void
}

function draftOf(challenge: SavingsChallenge): PlanDraft {
  return {
    targetText: formatMoneyInput(challenge.targetAmount),
    mode: challenge.mode,
    fixedText: challenge.fixedAmount ? formatMoneyInput(challenge.fixedAmount) : '',
    rows: challenge.cells.map((cell) => ({
      key: cell.id,
      id: cell.id,
      text: formatMoneyInput(cell.amount),
    })),
  }
}

/** Gerir um desafio: dados, quadrados, arquivar e apagar. Os quadrados pagos ficam protegidos. */
export function ChallengeSettings({
  challenge,
  paidCellIds,
  hasDeposits,
  context,
  onChanged,
  onDeleted,
}: ChallengeSettingsProps) {
  const [name, setName] = useState(challenge.name)
  const [description, setDescription] = useState(challenge.description ?? '')
  const [startDate, setStartDate] = useState<string>(challenge.startDate)
  const [endDate, setEndDate] = useState<string>(challenge.expectedEndDate ?? '')
  const [draft, setDraft] = useState<PlanDraft>(() => draftOf(challenge))
  const [rows, setRows] = useState<CellRow[]>(() =>
    challenge.cells.map((cell) => ({
      key: cell.id,
      id: cell.id,
      text: formatMoneyInput(cell.amount),
      locked: paidCellIds.has(cell.id),
    })),
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const anyPaid = paidCellIds.size > 0

  const run = async (action: () => Promise<unknown>, okText: string, after = onChanged) => {
    setSaving(true)
    setMessage(null)
    try {
      await action()
      setMessage({ kind: 'ok', text: okText })
      after()
    } catch (caught) {
      setMessage({
        kind: 'error',
        text: caught instanceof Error ? caught.message : 'Não foi possível guardar.',
      })
    } finally {
      setSaving(false)
    }
  }

  const saveDetails = () =>
    run(
      () =>
        updateChallengeDetails(
          challenge.id,
          {
            name,
            description,
            startDate,
            ...(endDate ? { expectedEndDate: endDate } : {}),
          },
          context,
        ),
      'Dados guardados.',
    )

  const plan = readPlan(draft)
  const savePlan = () => {
    if (!plan.ok) return Promise.resolve()
    return run(
      () => replaceChallengePlan(challenge.id, plan.plan, context),
      'Quadrados actualizados.',
    )
  }

  const values = parseRows(rows)
  const saveCells = () => {
    if (values === null) return Promise.resolve()
    return run(
      () =>
        editCustomCells(
          challenge.id,
          rows.map((row, index) => ({
            ...(row.id ? { id: row.id } : {}),
            amount: values[index] ?? 0,
          })),
          context,
        ),
      'Quadrados actualizados.',
    )
  }

  return (
    <section
      aria-label="Gerir desafio"
      className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-4"
    >
      <form
        noValidate
        aria-label="Dados do desafio"
        onSubmit={(event) => {
          event.preventDefault()
          void saveDetails()
        }}
        className="flex flex-col gap-3"
      >
        <h2 className="text-lg font-bold">Dados</h2>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="gerir-nome" className="text-sm font-semibold">
            Nome
          </label>
          <input
            id="gerir-nome"
            type="text"
            autoComplete="off"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="gerir-descricao" className="text-sm font-semibold">
            Descrição
          </label>
          <input
            id="gerir-descricao"
            type="text"
            autoComplete="off"
            maxLength={300}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gerir-inicio" className="text-sm font-semibold">
              Início
            </label>
            <input
              id="gerir-inicio"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gerir-fim" className="text-sm font-semibold">
              Previsto acabar
            </label>
            <input
              id="gerir-fim"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
        <Button type="submit" disabled={saving}>
          Guardar dados
        </Button>
      </form>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Meta e quadrados</h2>
        {!anyPaid ? (
          <>
            <PlanFields idPrefix="gerir" draft={draft} onChange={setDraft} />
            <Button disabled={!plan.ok || saving} onClick={() => void savePlan()}>
              Guardar meta e quadrados
            </Button>
          </>
        ) : challenge.mode === 'custom' ? (
          <>
            <p className="text-sm text-muted">
              Os quadrados pagos estão protegidos. Podes mudar, acrescentar ou remover os pendentes.
            </p>
            <CustomCellsEditor rows={rows} target={challenge.targetAmount} onChange={setRows} />
            <Button disabled={values === null || saving} onClick={() => void saveCells()}>
              Guardar quadrados
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted">
            Já há quadrados pagos, por isso a meta e os valores estão protegidos. Para os mudar,
            estorna primeiro os depósitos.
          </p>
        )}
      </div>

      {message ? (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm font-medium ${message.kind === 'error' ? 'text-danger' : 'text-success'}`}
        >
          {message.text}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        {challenge.status === 'active' ? (
          <Button
            variant="text"
            disabled={saving}
            onClick={() =>
              void run(() => archiveChallenge(challenge.id, context), 'Desafio arquivado.')
            }
          >
            Arquivar desafio
          </Button>
        ) : (
          <Button
            variant="text"
            disabled={saving}
            onClick={() =>
              void run(() => unarchiveChallenge(challenge.id, context), 'Desafio reactivado.')
            }
          >
            Desarquivar desafio
          </Button>
        )}
        {hasDeposits ? (
          <p className="text-sm text-muted">
            Um desafio com depósitos não se apaga: arquiva-se, para o histórico ficar guardado.
          </p>
        ) : confirmDelete ? (
          <div role="alertdialog" aria-label="Apagar desafio" className="flex flex-col gap-2">
            <p className="text-sm">Apagar este desafio? Serve para desafios criados por engano.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="text" onClick={() => setConfirmDelete(false)}>
                Não apagar
              </Button>
              <Button
                variant="danger"
                disabled={saving}
                onClick={() =>
                  void run(
                    () => deleteChallenge(challenge.id, context),
                    'Desafio apagado.',
                    onDeleted,
                  )
                }
              >
                Sim, apagar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="dangerText" onClick={() => setConfirmDelete(true)}>
            Apagar (criei por engano)
          </Button>
        )}
      </div>
    </section>
  )
}
