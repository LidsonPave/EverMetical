import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { configuredAuth, clearAuthSession, updatePassword } from './supabaseAuth'

/** Shown only for the Supabase recovery callback, before the hash router starts. */
export function PasswordRecoveryScreen() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [working, setWorking] = useState(false)
  const config = configuredAuth()
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (working) return
    if (!config) {
      setError('Configuração do Supabase em falta.')
      return
    }
    if (password.length < 10) {
      setError('Usa pelo menos 10 caracteres.')
      return
    }
    setWorking(true)
    setError('')
    try {
      await updatePassword(config, password)
      setDone(true)
      setPassword('')
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Não foi possível alterar a palavra-passe.',
      )
    } finally {
      setWorking(false)
    }
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <h1 className="text-2xl font-bold">Recuperar acesso</h1>
      {done ? (
        <>
          <p>Palavra-passe actualizada. Entra novamente na tua conta.</p>
          <a className="text-primary" href="#/">
            Voltar ao EverMetical
          </a>
        </>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-2">
            Nova palavra-passe
            <input
              className="h-12 rounded-xl border border-border bg-surface px-3"
              type="password"
              minLength={10}
              required
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={working}>
            Guardar palavra-passe
          </Button>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
        </form>
      )}
      <button
        type="button"
        className="text-left text-sm text-muted"
        onClick={() => {
          clearAuthSession()
          window.location.href = window.location.pathname + '#/'
        }}
      >
        Cancelar
      </button>
    </main>
  )
}
