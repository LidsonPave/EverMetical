import { RouterProvider } from 'react-router'
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow'
import { AppLock } from '../features/security/AppLock'
import { useSettings } from './providers/SettingsContext'
import { router } from './router'
import { useTheme } from './theme'

/** First-time budget setup now happens after online registration/sign-in. */
export function AuthenticatedAppContent() {
  const { settings, reload } = useSettings()
  useTheme(settings.theme)
  if (!settings.onboardingCompleted) return <OnboardingFlow onComplete={reload} />
  return <AppLock><RouterProvider router={router} /></AppLock>
}
