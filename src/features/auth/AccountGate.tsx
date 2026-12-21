import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ShieldCheck, Wallet } from 'lucide-react'
import { AuthenticatedAppContent } from '../../app/AuthenticatedAppContent'
import { StorageGate } from '../../app/providers/StorageGate'
import { db, createDatabase } from '../../data/db/database'
import { defaultContext } from '../../domain/services/context'
import { CloudAccountPanel } from './CloudAccountPanel'
import { AutoSyncRunner } from '../sync/AutoSyncRunner'
import {
  configuredAuth,
  clearAuthSession,
  readAuthSession,
  validateRemoteSession,
  type AuthSession,
} from './supabaseAuth'

type GateState =
  | { kind: 'signed-out' }
  | { kind: 'checking'; session: AuthSession }
  | { kind: 'ready'; session: AuthSession; offline: boolean }

/** Each online identity gets an independent Dexie database; legacy records remain in 'evermetical'. */
export function userDatabaseName(uid: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid)) {
    throw new Error('Identificador de conta inválido.')
  }
  return `evermetical-account-${uid.toLowerCase()}`
}

function LoggedInBudget({ session, offline }: { session: AuthSession; offline: boolean }) {
  const database = useMemo(
    () => createDatabase(userDatabaseName(session.user.id)),
    [session.user.id],
  )
  const serviceContext = useMemo(() => ({ ...defaultContext, database }), [database])

  useLayoutEffect(() => {
    // Existing screens/services use defaultContext, so bind it only while this account is mounted.
    defaultContext.database = database
    return () => {
      if (defaultContext.database === database) defaultContext.database = db
      // Do not close here: React StrictMode replays effect cleanup during development.
    }
  }, [database])

  return (
    <>
      {offline && (
        <div
          role="status"
          className="border-b border-border bg-surface px-4 py-2 text-center text-sm text-muted"
        >
          Sem ligação: os dados locais continuam disponíveis. As alterações serão verificadas quando
          a Internet voltar, se a sincronização estiver ligada.
        </div>
      )}
      <StorageGate database={database}>
        <AutoSyncRunner uid={session.user.id} context={serviceContext} />
        <AuthenticatedAppContent />
      </StorageGate>
    </>
  )
}

export function AccountGate() {
  const config = useMemo(() => configuredAuth(), [])
  const [state, setState] = useState<GateState>(() => {
    const cached = readAuthSession()
    return cached ? { kind: 'checking', session: cached } : { kind: 'signed-out' }
  })

  useEffect(() => {
    if (!config) return
    let active = true
    if (state.kind !== 'checking') return
    // Never trust the cached account id for a fresh online session without checking it remotely.
    void validateRemoteSession(config).then(
      (validated) => {
        if (active)
          setState(
            validated
              ? { kind: 'ready', session: validated, offline: false }
              : { kind: 'signed-out' },
          )
      },
      (error) => {
        // A revoked / invalid online session must not be treated as an offline login.
        if (!(error instanceof Error) || !error.message.startsWith('Sem ligação ao servidor.')) {
          clearAuthSession()
          if (active) setState({ kind: 'signed-out' })
          return
        }
        // Só uma identidade anteriormente autenticada neste separador pode
        // usar os dados locais offline; não voltar a pedir refresh sem Internet.
        const cached = readAuthSession()
        if (active)
          setState(
            cached ? { kind: 'ready', session: cached, offline: true } : { kind: 'signed-out' },
          )
      },
    )
    return () => {
      active = false
    }
  }, [config, state.kind])

  useEffect(() => {
    function changed() {
      const session = readAuthSession()
      setState(session ? { kind: 'checking', session } : { kind: 'signed-out' })
    }
    window.addEventListener('evermetical:account-changed', changed)
    return () => window.removeEventListener('evermetical:account-changed', changed)
  }, [])

  useEffect(() => {
    if (state.kind !== 'ready' || state.offline) return
    // Se a rede cair durante uma sessão válida, mostrar o estado offline.
    // O orçamento fica na base local desta conta; não enviamos pedidos online.
    const markOffline = () => {
      setState((current) =>
        current.kind === 'ready' && current.session.user.id === state.session.user.id
          ? { ...current, offline: true }
          : current,
      )
    }
    window.addEventListener('offline', markOffline)
    return () => window.removeEventListener('offline', markOffline)
  }, [state])

  useEffect(() => {
    if (state.kind !== 'ready' || !state.offline) return
    // Quando a Internet regressa, confirmar a sessão no servidor ANTES de
    // voltar a apresentar o orçamento como ligado. Uma sessão revogada sai.
    const revalidate = () => {
      const cached = readAuthSession()
      setState(
        cached && cached.user.id === state.session.user.id
          ? { kind: 'checking', session: cached }
          : { kind: 'signed-out' },
      )
    }
    window.addEventListener('online', revalidate)
    return () => window.removeEventListener('online', revalidate)
  }, [state])

  if (!config) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
        <h1 className="text-xl font-bold">EverMetical</h1>
        <p>
          Para criar uma conta, configura o Supabase no ficheiro <code>.env.local</code> e reinicia
          a aplicação.
        </p>
        <p className="text-sm text-muted">
          O orçamento que já guardaste neste dispositivo não foi apagado.
        </p>
      </main>
    )
  }

  if (state.kind === 'checking') {
    return (
      <main
        className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-5"
        role="status"
      >
        A verificar a tua conta…
      </main>
    )
  }

  if (state.kind === 'ready')
    return (
      <LoggedInBudget key={state.session.user.id} session={state.session} offline={state.offline} />
    )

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
      <p className="text-sm text-muted">
        Cria a tua conta ou entra para começares a organizar os teus meticais.
      </p>
      <section
        aria-label="Aceder ao EverMetical"
        className="rounded-2xl border border-border bg-surface p-4"
      >
        <CloudAccountPanel
          initialMode="signup"
          onAuthenticated={(session) => {
            window.history.replaceState(
              null,
              '',
              `${window.location.pathname}${window.location.search}#/`,
            )
            setState({ kind: 'ready', session, offline: false })
          }}
          hidePreview
        />
      </section>
      <p className="flex items-start gap-2 text-sm text-muted">
        <ShieldCheck className="mt-0.5 shrink-0 text-primary" size={18} aria-hidden="true" />
        Os dados de cada conta ficam separados neste telemóvel. Para manteres o teu orçamento
        actualizado noutros dispositivos, activa «Guardar os meus dados» nas Configurações.
      </p>
    </main>
  )
}
