import { useState } from 'react'
import { CloudAccountPanel, type Mode } from '../auth/CloudAccountPanel'
import { configuredAuth, type AuthSession } from '../auth/supabaseAuth'

export type View = 'choices' | Mode

/** Apresentação antes de qualquer pedido de registo (D68). */
export function StartScreen({
  onContinueLocal,
  onAuthenticated,
  initialView = 'choices',
}: {
  onContinueLocal: () => void
  onAuthenticated: (session: AuthSession) => void
  initialView?: View
}) {
  const [view, setView] = useState<View>(
    initialView !== 'choices' && configuredAuth() === null ? 'choices' : initialView,
  )
  const accountsAvailable = configuredAuth() !== null

  if (view !== 'choices') {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
        <h1 className="text-2xl font-bold">
          {view === 'signup' ? 'Criar conta' : view === 'signin' ? 'Entrar' : 'Recuperar acesso'}
        </h1>
        <section
          aria-label="Aceder à conta"
          className="rounded-2xl border border-border bg-surface p-4"
        >
          <CloudAccountPanel
            initialMode={view}
            hideTitle
            onModeChange={setView}
            onAuthenticated={(session) => {
              window.history.replaceState(
                null,
                '',
                `${window.location.pathname}${window.location.search}#/`,
              )
              onAuthenticated(session)
            }}
            hidePreview
          />
        </section>
        <button
          type="button"
          className="min-h-12 rounded-xl border border-border px-4 font-semibold"
          onClick={() => setView('choices')}
        >
          Voltar
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Como queres começar?</h1>
        <p className="text-muted">
          A conta é opcional. Os teus dados ficam sempre neste telemóvel e a app funciona sem
          Internet. Com conta, podes guardar uma cópia cifrada online e usar noutro aparelho.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className="min-h-12 rounded-xl bg-primary px-4 font-semibold text-on-accent"
          onClick={onContinueLocal}
        >
          Continuar sem conta
        </button>
        {accountsAvailable ? (
          <>
            <button
              type="button"
              className="min-h-12 rounded-xl border border-border px-4 font-semibold"
              onClick={() => setView('signup')}
            >
              Criar conta
            </button>
            <button
              type="button"
              className="min-h-12 rounded-xl border border-border px-4 font-semibold"
              onClick={() => setView('signin')}
            >
              Já tenho conta
            </button>
          </>
        ) : null}
      </div>
    </main>
  )
}
