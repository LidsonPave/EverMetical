import { RouterProvider } from 'react-router'
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow'
import { PwaUpdatePrompt } from './providers/PwaUpdatePrompt'
import { useSettings } from './providers/SettingsContext'
import { StorageGate } from './providers/StorageGate'
import { router } from './router'

/** Primeiro acesso enquanto não estiver concluído (D47); depois, a aplicação. */
function AppContent() {
  const { settings, reload } = useSettings()
  if (!settings.onboardingCompleted) {
    return <OnboardingFlow onComplete={reload} />
  }
  return <RouterProvider router={router} />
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
