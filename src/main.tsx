import '@fontsource-variable/inter'
import './styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { PasswordRecoveryScreen } from './features/auth/PasswordRecoveryScreen'
import { consumeSupabaseCallback } from './features/auth/supabaseAuth'
import { WelcomeStep } from './features/onboarding/WelcomeStep'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Elemento #root não encontrado em index.html')
}

// Pré-visualização pública e exclusivamente visual: não inicia configuração nem grava dados.
const isWelcomePreview = window.location.pathname === '/preview/boas-vindas'
const isRecovery = isWelcomePreview ? false : consumeSupabaseCallback()
const leavePreview = () => window.location.assign('/')

createRoot(rootElement).render(
  <StrictMode>
    {isWelcomePreview ? (
      <>
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 text-sm">
          <span className="font-semibold">Pré-visualização · sem alterações à conta</span>
          <a href="/" className="shrink-0 font-semibold text-primary underline underline-offset-4">
            Sair
          </a>
        </div>
        <WelcomeStep onStart={leavePreview} />
      </>
    ) : isRecovery ? (
      <PasswordRecoveryScreen />
    ) : (
      <App />
    )}
  </StrictMode>,
)
