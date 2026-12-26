import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { AuthenticatedAppContent } from '../../app/AuthenticatedAppContent'
import { StorageGate } from '../../app/providers/StorageGate'
import { createDatabase, db } from '../../data/db/database'
import { defaultContext } from '../../domain/services/context'
import { readAuthSession } from '../auth/supabaseAuth'
import { AutoSyncRunner } from '../sync/AutoSyncRunner'
import { ActiveDatasetContext } from './activeDataset'
import { ChooseDatasetScreen } from './ChooseDatasetScreen'
import { readMarker, writeMarker } from './datasetMarker'
import { discoverDatasets } from './datasetProbe'
import {
  accountDatasetName,
  isAccountDataset,
  LOCAL_DATASET,
  resolveDataset,
  type DatasetInfo,
} from './datasetResolver'
import { FirstExperience } from './FirstExperience'
import { switchDataset } from './switchDataset'
import { useAccountSession } from './useAccountSession'

type GateState =
  | { kind: 'resolving' }
  | { kind: 'start' }
  | { kind: 'choose'; candidates: DatasetInfo[] }
  | { kind: 'open'; name: string }
  | { kind: 'error' }

function cachedUid(): string | null {
  try {
    return readAuthSession()?.user.id ?? null
  } catch {
    return null
  }
}

function safeAccountDataset(uid: string): string | null {
  try {
    return accountDatasetName(uid)
  } catch {
    return null
  }
}

function OpenDataset({ name, introSeen }: { name: string; introSeen: boolean }) {
  const { session, offline } = useAccountSession()
  const [dismissed, setDismissed] = useState(false)
  const database = useMemo(() => (name === LOCAL_DATASET ? db : createDatabase(name)), [name])
  const serviceContext = useMemo(() => ({ ...defaultContext, database }), [database])

  useLayoutEffect(() => {
    // Os ecrãs e serviços usam defaultContext: liga-o ao dataset aberto só enquanto está aberto.
    defaultContext.database = database
    return () => {
      if (defaultContext.database === database) defaultContext.database = db
      // Não fechar aqui: o React StrictMode repete a limpeza em desenvolvimento.
    }
  }, [database])

  const sessionDataset = session ? safeAccountDataset(session.user.id) : null
  const syncs = sessionDataset !== null && sessionDataset === name
  const mismatch = session !== null && !syncs && !dismissed
  // Uma conta diferente da dos dados abertos nunca é consultada: a configuração fica local.
  const mode = session !== null && !syncs ? 'local' : isAccountDataset(name) ? 'account' : 'local'

  return (
    <>
      {syncs && offline && (
        <div
          role="status"
          className="border-b border-border bg-surface px-4 py-2 text-center text-sm text-muted"
        >
          Sem ligação: os dados locais continuam disponíveis. As alterações serão verificadas quando
          a Internet voltar, se a sincronização estiver ligada.
        </div>
      )}
      {mismatch && (
        <div
          role="alert"
          className="flex flex-col gap-2 border-b border-border bg-surface px-4 py-3 text-sm"
        >
          <p>
            {isAccountDataset(name)
              ? 'Entraste com uma conta diferente da dos dados que estão abertos. Por segurança, não vamos sincronizar nem misturar dados.'
              : 'Entraste numa conta, mas estes dados estão só neste telemóvel. Por segurança, não vamos sincronizar nem misturar dados.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {sessionDataset && (
              <button
                type="button"
                className="min-h-11 rounded-xl border border-border px-3 font-semibold"
                onClick={() => switchDataset(sessionDataset)}
              >
                Abrir os dados desta conta
              </button>
            )}
            <button
              type="button"
              className="min-h-11 rounded-xl border border-border px-3 font-semibold"
              onClick={() => setDismissed(true)}
            >
              Continuar sem sincronizar
            </button>
          </div>
          <p className="text-muted">Nenhum dos conjuntos de dados é apagado.</p>
        </div>
      )}
      <ActiveDatasetContext.Provider value={name}>
        <StorageGate database={database}>
          {syncs && session && <AutoSyncRunner uid={session.user.id} context={serviceContext} />}
          <AuthenticatedAppContent mode={mode} skipWelcome={introSeen} />
        </StorageGate>
      </ActiveDatasetContext.Provider>
    </>
  )
}

/** Entrada da app: abre os dados deste telemóvel sem exigir conta nem Internet (D66). */
export function DatasetGate() {
  const [state, setState] = useState<GateState>({ kind: 'resolving' })
  const [introSeen, setIntroSeen] = useState(false)

  useEffect(() => {
    let active = true
    void discoverDatasets().then(
      ({ listed, infos }) => {
        if (!active) return
        const result = resolveDataset({
          marker: readMarker(),
          sessionUid: cachedUid(),
          listed,
          infos,
        })
        if (result.kind === 'open') {
          writeMarker(result.name)
          setState({ kind: 'open', name: result.name })
        } else {
          setState(result)
        }
      },
      () => {
        if (active) setState({ kind: 'error' })
      },
    )
    return () => {
      active = false
    }
  }, [])

  function open(name: string) {
    writeMarker(name)
    setState({ kind: 'open', name })
  }

  if (state.kind === 'resolving') {
    return (
      <main role="status" className="flex min-h-dvh items-center justify-center px-5 text-center">
        A abrir os teus dados…
      </main>
    )
  }
  if (state.kind === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
        <h1 className="text-xl font-bold">Não foi possível abrir os teus dados</h1>
        <p className="text-muted">
          O navegador não permitiu aceder ao armazenamento deste dispositivo. Nada foi apagado.
          Tenta novamente.
        </p>
        <button
          type="button"
          className="min-h-12 rounded-xl bg-primary px-4 font-semibold text-on-accent"
          onClick={() => window.location.reload()}
        >
          Tentar novamente
        </button>
      </main>
    )
  }
  if (state.kind === 'choose') {
    return <ChooseDatasetScreen candidates={state.candidates} onChoose={open} />
  }
  if (state.kind === 'start') {
    return (
      <FirstExperience
        onContinueLocal={() => {
          setIntroSeen(true)
          open(LOCAL_DATASET)
        }}
        onAuthenticated={(session) => {
          const name = safeAccountDataset(session.user.id)
          if (!name) return
          setIntroSeen(true)
          open(name)
        }}
      />
    )
  }
  return <OpenDataset key={state.name} name={state.name} introSeen={introSeen} />
}
