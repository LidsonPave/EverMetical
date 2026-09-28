import { useState } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { eviStateOf, resetEviTips, setEviTips } from '../../domain/services/eviService'

/** Configurações da Evi (DE9): dicas ligadas/desligadas e mostrar outra vez. */
export function EviSettings({ context = defaultContext }: { context?: ServiceContext }) {
  const { settings, reload } = useSettings()
  const { tips } = eviStateOf(settings)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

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
        <button
          type="button"
          role="switch"
          aria-checked={tips}
          aria-labelledby="evi-dicas"
          disabled={busy}
          onClick={() => run(() => setEviTips(!tips, context))}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
            tips ? 'bg-primary' : 'bg-border'
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-1 size-6 rounded-full bg-surface shadow transition-all ${
              tips ? 'left-7' : 'left-1'
            }`}
          />
        </button>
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
    </div>
  )
}
