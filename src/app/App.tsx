import { PwaUpdatePrompt } from './providers/PwaUpdatePrompt'
import { AccountGate } from '../features/auth/AccountGate'

/** Authentication precedes any financial database access. */
export function App() {
  return (
    <>
      <AccountGate />
      <PwaUpdatePrompt />
    </>
  )
}
