import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router'
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow'
import { AppLock } from '../features/security/AppLock'
import { CloudVaultPanel } from '../features/sync/CloudVaultPanel'
import {
  configuredAuth,
  readAuthSession,
  validateRemoteSession,
} from '../features/auth/supabaseAuth'
import { fetchCloudVault } from '../features/sync/cloudVaultService'
import { useSettings } from './providers/SettingsContext'
import { router } from './router'
import { useTheme } from './theme'

/** 'local': dados só neste telemóvel; 'account': dataset de uma conta. */
export type DatasetMode = 'local' | 'account'

type FirstAccessState = 'checking' | 'new' | 'restore' | 'error'

/** Só mostra a configuração inicial depois de verificar se há dados da conta na nuvem. */
function FirstAccessGate({ mode, skipWelcome }: { mode: DatasetMode; skipWelcome: boolean }) {
  const { reload } = useSettings()
  const [state, setState] = useState<FirstAccessState>(mode === 'local' ? 'new' : 'checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (mode === 'local') return
    let active = true
    const check = async () => {
      const config = configuredAuth()
      const cached = readAuthSession()
      // Sem conta ligada não há cofre a verificar: a configuração é local (D66).
      if (!cached) {
        if (active) setState('new')
        return
      }
      if (!config) throw new Error('Sessão indisponível')
      const session = await validateRemoteSession(config)
      if (!session || session.user.id !== cached.user.id) throw new Error('Sessão não confirmada')
      const vault = await fetchCloudVault(config, session)
      if (active) setState(vault ? 'restore' : 'new')
    }
    void check().catch(() => {
      if (active) setState('error')
    })
    return () => {
      active = false
    }
  }, [attempt, mode])

  if (state === 'checking') {
    return (
      <main role="status" className="flex min-h-dvh items-center justify-center px-5 text-center">
        A verificar os dados da tua conta…
      </main>
    )
  }
  if (state === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
        <h1 className="text-xl font-bold">Não conseguimos verificar os teus dados</h1>
        <p className="text-muted">
          Não vamos iniciar uma configuração nova enquanto não confirmarmos se tens dados guardados.
          Verifica a Internet e tenta novamente.
        </p>
        <button
          type="button"
          className="min-h-12 rounded-xl bg-primary px-4 font-semibold text-on-accent"
          onClick={() => {
            setState('checking')
            setAttempt((n) => n + 1)
          }}
        >
          Tentar novamente
        </button>
      </main>
    )
  }
  if (state === 'restore') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-5 py-8">
        <h1 className="text-2xl font-bold">Bem-vindo de volta!</h1>
        <p className="text-muted">
          Encontrámos uma cópia cifrada da tua conta. Recupera os teus dados para continuares no
          dashboard. Usa o mesmo código de recuperação que criaste quando guardaste a cópia.
        </p>
        <CloudVaultPanel />
        <p className="text-sm text-muted">
          A recuperação é opcional, mas evita criares um orçamento diferente por engano.
        </p>
      </main>
    )
  }
  return <OnboardingFlow onComplete={reload} skipWelcome={skipWelcome} />
}

/** Utilizadores com configuração concluída entram directamente no dashboard. */
export function AuthenticatedAppContent({
  mode,
  skipWelcome = false,
}: {
  mode: DatasetMode
  skipWelcome?: boolean
}) {
  const { settings } = useSettings()
  useTheme(settings.theme)
  if (!settings.onboardingCompleted)
    return <FirstAccessGate mode={mode} skipWelcome={skipWelcome} />
  return (
    <AppLock>
      <RouterProvider router={router} />
    </AppLock>
  )
}
