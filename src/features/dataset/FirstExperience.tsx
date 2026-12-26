import { useState } from 'react'
import { WelcomeStep } from '../onboarding/WelcomeStep'
import type { AuthSession } from '../auth/supabaseAuth'
import { FeaturesIntro } from './FeaturesIntro'
import { StartScreen } from './StartScreen'

type Stage = 'welcome' | 'features' | 'account' | 'signin'

/**
 * Primeira abertura (D68): apresentação → três benefícios (saltável) → conta opcional.
 * Nada aqui pede registo antes de explicar o valor da app, nem exige Internet.
 */
export function FirstExperience({
  onContinueLocal,
  onAuthenticated,
}: {
  onContinueLocal: () => void
  onAuthenticated: (session: AuthSession) => void
}) {
  const [stage, setStage] = useState<Stage>('welcome')

  if (stage === 'welcome') {
    return <WelcomeStep onStart={() => setStage('features')} onSignIn={() => setStage('signin')} />
  }
  if (stage === 'features') return <FeaturesIntro onDone={() => setStage('account')} />
  return (
    <StartScreen
      initialView={stage === 'signin' ? 'signin' : 'choices'}
      onContinueLocal={onContinueLocal}
      onAuthenticated={onAuthenticated}
    />
  )
}
