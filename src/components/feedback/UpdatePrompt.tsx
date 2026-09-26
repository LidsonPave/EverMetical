interface UpdatePromptProps {
  needRefresh: boolean
  offlineReady: boolean
  onUpdate: () => void
  onDismiss: () => void
}

const buttonBase =
  'min-h-12 rounded-xl px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

/** Aviso discreto: nova versão disponível ou aplicação pronta para funcionar sem Internet. */
export function UpdatePrompt({
  needRefresh,
  offlineReady,
  onUpdate,
  onDismiss,
}: UpdatePromptProps) {
  if (!needRefresh && !offlineReady) {
    return null
  }

  return (
    <section
      aria-live="polite"
      aria-label="Estado da aplicação"
      className="fixed inset-x-4 bottom-above-nav z-10 mx-auto max-w-xl rounded-xl border border-border bg-surface p-4 shadow-lg"
    >
      <p className="text-text">
        {needRefresh
          ? 'Há uma nova versão do EverMetical.'
          : 'O EverMetical já funciona sem Internet.'}
      </p>
      <div className="mt-3 flex justify-end gap-2">
        {needRefresh ? (
          <button
            type="button"
            onClick={onUpdate}
            className={`${buttonBase} bg-primary text-on-accent`}
          >
            Actualizar
          </button>
        ) : null}
        <button type="button" onClick={onDismiss} className={`${buttonBase} text-primary`}>
          {needRefresh ? 'Agora não' : 'Fechar'}
        </button>
      </div>
    </section>
  )
}
