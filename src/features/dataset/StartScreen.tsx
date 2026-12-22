import { useState } from 'react'
import { PiggyBank, ShieldCheck, Wallet, WifiOff } from 'lucide-react'
import { CloudAccountPanel } from '../auth/CloudAccountPanel'
import { configuredAuth, type AuthSession } from '../auth/supabaseAuth'

type View = 'choices' | 'signup' | 'signin'

/** Apresentação antes de qualquer pedido de registo (D68). */
export function StartScreen({
  onContinueLocal,
  onAuthenticated,
}: {
  onContinueLocal: () => void
  onAuthenticated: (session: AuthSession) => void
}) {
  const [view, setView] = useState<View>('choices')
  const accountsAvailable = configuredAuth() !== null

  if (view !== 'choices') {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
        <h1 className="text-2xl font-bold">{view === 'signup' ? 'Criar conta' : 'Entrar'}</h1>
        <section
          aria-label="Aceder à conta"
          className="rounded-2xl border border-border bg-surface p-4"
        >
          <CloudAccountPanel
            initialMode={view}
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
      <div className="flex items-center gap-3">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-petrol text-highlight">
          <Wallet size={27} aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-primary">EverMetical</p>
          <h1 className="text-2xl font-bold">O teu dinheiro, com propósito.</h1>
        </div>
      </div>
      <ul className="flex flex-col gap-3 text-sm text-muted">
        <li className="flex items-start gap-2">
          <PiggyBank className="mt-0.5 shrink-0 text-primary" size={18} aria-hidden="true" />
          Dá um destino a cada metical: despesas, poupança, dívidas e xitique no mesmo sítio.
        </li>
        <li className="flex items-start gap-2">
          <WifiOff className="mt-0.5 shrink-0 text-primary" size={18} aria-hidden="true" />
          Funciona sem Internet. Os teus dados ficam guardados neste telemóvel.
        </li>
        <li className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 shrink-0 text-primary" size={18} aria-hidden="true" />A
          conta é opcional: serve para guardares uma cópia cifrada e usares noutros aparelhos.
        </li>
      </ul>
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
        ) : (
          <p className="text-sm text-muted">
            As contas online não estão disponíveis neste momento. Podes usar a app normalmente e
            criar a conta mais tarde.
          </p>
        )}
      </div>
    </main>
  )
}
