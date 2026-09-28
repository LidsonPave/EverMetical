import { useEffect, useState } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { eviStateOf, resetEviTips, setEviTips } from '../../domain/services/eviService'
import {
  deleteSmsRules,
  isSmsLearningOn,
  loadSmsPreferences,
  setSmsLearning,
  type SmsPreferenceView,
} from '../../domain/services/smsLearningService'

function Switch({
  checked,
  labelledBy,
  disabled,
  onToggle,
}: {
  checked: boolean
  labelledBy: string
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={onToggle}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
        checked ? 'bg-primary' : 'bg-border'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 size-6 rounded-full bg-surface shadow transition-all ${
          checked ? 'left-7' : 'left-1'
        }`}
      />
    </button>
  )
}

/** Configurações da Evi (DE9): dicas ligadas/desligadas e mostrar outra vez. */
export function EviSettings({ context = defaultContext }: { context?: ServiceContext }) {
  const { settings, reload } = useSettings()
  const { tips } = eviStateOf(settings)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const learning = isSmsLearningOn(settings)
  const [preferences, setPreferences] = useState<SmsPreferenceView[] | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    loadSmsPreferences(context).then(
      (items) => {
        if (active) setPreferences(items)
      },
      () => {
        if (active) setPreferences([])
      },
    )
    return () => {
      active = false
    }
  }, [context, version])

  const run = (operation: () => Promise<unknown>, after?: () => void) => {
    setBusy(true)
    operation().then(
      () => {
        after?.()
        setBusy(false)
        reload()
      },
      () => setBusy(false),
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="flex grow flex-col">
          <span id="evi-dicas" className="font-semibold">
            Dicas da Evi
          </span>
          <span className="text-sm text-muted">
            Ajudas curtas quando começas a usar uma parte da app. A situação do Início e as
            respostas depois de gravar continuam sempre.
          </span>
        </span>
        <Switch
          checked={tips}
          labelledBy="evi-dicas"
          disabled={busy}
          onToggle={() => run(() => setEviTips(!tips, context))}
        />
      </div>
      <div className="flex flex-col gap-1 border-t border-border pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(
              () => resetEviTips(context),
              () => setDone(true),
            )
          }
          className="min-h-11 self-start rounded-xl text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          Mostrar outra vez as dicas
        </button>
        {done ? (
          <p role="status" className="text-sm text-muted">
            Pronto: as dicas que fechaste voltam a aparecer.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex items-center gap-3">
          <span className="flex grow flex-col">
            <span id="evi-sugestoes" className="font-semibold">
              Sugestões personalizadas
            </span>
            <span className="text-sm text-muted">
              O EverMetical pode guardar algumas das tuas escolhas no Colar SMS (por exemplo, a
              categoria de um comerciante) para melhorar sugestões futuras. Fica só neste telemóvel,
              e tu confirmas sempre.
            </span>
          </span>
          <Switch
            checked={learning}
            labelledBy="evi-sugestoes"
            disabled={busy}
            onToggle={() => run(() => setSmsLearning(!learning, context))}
          />
        </div>
        {preferences && preferences.some((item) => item.established) ? (
          <ul aria-label="Preferências aprendidas" className="flex flex-col gap-1 text-sm">
            {preferences
              .filter((item) => item.established)
              .slice(0, 10)
              .map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <span className="truncate">{item.label}</span>
                  <span className="shrink-0 text-muted">{item.value}</span>
                </li>
              ))}
          </ul>
        ) : null}
        {preferences && preferences.length > 0 ? (
          confirmDelete ? (
            <div
              role="alertdialog"
              aria-label="Apagar preferências"
              className="flex flex-col gap-2"
            >
              <p className="text-sm">
                Apagar as {preferences.length} preferências aprendidas? As sugestões voltam ao
                normal. Os teus movimentos não mudam.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-11 rounded-xl text-sm font-semibold text-primary"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => deleteSmsRules(context),
                      () => {
                        setConfirmDelete(false)
                        setVersion((value) => value + 1)
                      },
                    )
                  }
                  className="min-h-11 rounded-xl bg-danger text-sm font-semibold text-on-accent"
                >
                  Sim, apagar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-11 self-start rounded-xl text-sm font-semibold text-danger focus-visible:outline-2 focus-visible:outline-primary"
            >
              Apagar preferências aprendidas
            </button>
          )
        ) : (
          <p className="text-sm text-muted">Ainda não há preferências aprendidas.</p>
        )}
      </div>
    </div>
  )
}
