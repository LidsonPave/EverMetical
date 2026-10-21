import '@fontsource-variable/inter'
import './styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { PasswordRecoveryScreen } from './features/auth/PasswordRecoveryScreen'
import { consumeSupabaseCallback } from './features/auth/supabaseAuth'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Elemento #root não encontrado em index.html')
}

const isRecovery = consumeSupabaseCallback()

createRoot(rootElement).render(
  <StrictMode>
    {isRecovery ? <PasswordRecoveryScreen /> : <App />}
  </StrictMode>,
)
