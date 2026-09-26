import { RouterProvider } from 'react-router'
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow'
import { AppLock } from '../features/security/AppLock'
import { PwaUpdatePrompt } from './providers/PwaUpdatePrompt'
import { useSettings } from './providers/SettingsContext'
import { StorageGate } from './providers/StorageGate'
import { router } from './router'
import { useTheme } from './theme'

/** Primeiro acesso enquanto não estiver concluído (D47); depois, a aplicação. */
function AppContent() {
  const { settings, reload } = useSettings()
  useTheme(settings.theme)
  if (!settings.onboardingCompleted) {
    return <OnboardingFlow onComplete={reload} />
  }
  return (
    <AppLock>
      <RouterProvider router={router} />
    </AppLock>
  )
}

export function App() {
  return (
    <>
      <StorageGate>
        <AppContent />
      </StorageGate>
      <PwaUpdatePrompt />
    </>
  )
}
