import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router'
import { Button } from '../components/ui/Button'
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
/** Conta com cópia online: recuperar com o código, ou perceber o que fazer sem ele. */
function RestoreScreen({ onStartFresh }: { onStartFresh: () => void }) {
  const [help, setHelp] = useState<'none' | 'info' | 'confirm'>('none')
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-5 py-8">
      <h1 className="text-2xl font-bold">Bem-vindo de volta!</h1>
      <p className="text-muted">
        Encontrámos uma cópia cifrada da tua conta. Recupera os teus dados para continuares no
        dashboard. Usa o mesmo código de recuperação que criaste quando guardaste a cópia.
      </p>
      <CloudVaultPanel restoreOnly />
      {help === 'none' ? (
        <button
          type="button"
          className="min-h-11 self-start font-semibold text-primary"
          onClick={() => setHelp('info')}
        >
          Não tenho o código de recuperação
        </button>
      ) : (
        <section
          aria-label="Sem o código de recuperação"
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 text-sm"
        >
          <h2 className="text-base font-bold">Sem o código de recuperação</h2>
          <p>
            O código só existe contigo. Nem o EverMetical consegue repô-lo ou abrir a cópia sem ele:
            é isso que mantém os teus dados privados. A palavra-passe da conta é outra coisa e
            recupera-se por e-mail, mas não abre a cópia.
          </p>
          <p>O que podes fazer:</p>
          <ul className="list-disc pl-5">
            <li>
              Se ainda tens o telemóvel ou o navegador onde usavas a app, os dados continuam lá.
              Abre a app nesse sítio e guarda uma cópia em ficheiro (Configurações → Os teus dados).
            </li>
            <li>
              Se tens um ficheiro de cópia de segurança, podes importá-lo nas Configurações depois
              de entrares.
            </li>
            <li>
              Ou começa de novo neste telemóvel. A cópia online antiga não é apagada nem alterada.
            </li>
          </ul>
          {help === 'info' ? (
            <div className="flex flex-col gap-2">
              <Button onClick={() => setHelp('confirm')}>Começar de novo neste telemóvel</Button>
              <Button variant="text" onClick={() => setHelp('none')}>
                Voltar
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p role="alert" className="font-semibold">
                Vais criar um orçamento novo, separado da cópia online. A cópia online antiga fica
                intacta: a app não a substitui por dados novos.
              </p>
              <Button onClick={onStartFresh}>Sim, começar de novo</Button>
              <Button variant="text" onClick={() => setHelp('info')}>
                Cancelar
              </Button>
            </div>
          )}
        </section>
      )}
      <p className="text-sm text-muted">
        A recuperação é opcional, mas evita criares um orçamento diferente por engano.
      </p>
    </main>
  )
}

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
    return <RestoreScreen onStartFresh={() => setState('new')} />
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
