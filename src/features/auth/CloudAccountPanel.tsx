import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, LogOut, RefreshCw, CheckCircle2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import {
  configuredAuth,
  createAccount,
  getFreshSession,
  readAuthSession,
  requestPasswordRecovery,
  signIn,
  signOut,
  validateRemoteSession,
  AccountExistsError,
  type AuthSession,
} from './supabaseAuth'

export type Mode = 'signin' | 'signup' | 'recover'
const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-text focus:border-primary focus:outline-none'

/** Account connection is intentionally separate from the local financial database.
 * Do not offer synchronisation until Dexie is partitioned by auth.uid(). */
export function CloudAccountPanel({
  initialMode = 'signin',
  onAuthenticated,
  hidePreview = false,
  hideTitle = false,
  onModeChange,
}: {
  initialMode?: Mode
  onAuthenticated?: (session: AuthSession) => void
  hidePreview?: boolean
  /** O ecrã que contém o painel já mostra o título de cada modo. */
  hideTitle?: boolean
  onModeChange?: (mode: Mode) => void
} = {}) {
  const config = configuredAuth()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [session, setSession] = useState<AuthSession | null>(() => readAuthSession())
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!config || !session) return
    let active = true
    void validateRemoteSession(config).then(
      (valid) => {
        if (active) {
          setSession(valid)
          if (!valid) setMessage('Entra novamente para confirmar a tua conta.')
        }
      },
      () => {
        if (active) setMessage('Não foi possível confirmar a sessão. Pode estar sem internet.')
      },
    )
    return () => {
      active = false
    }
    // Validate only when this panel is mounted, not every time tokens are refreshed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!config)
    return (
      <div className="space-y-2 text-sm">
        <p className="font-semibold">Conta online por configurar</p>
        <p className="text-muted">
          O EverMetical continua a funcionar offline. Para ligar contas, configura o teu projecto
          Supabase conforme o ficheiro CONFIGURAR_SUPABASE.md.
        </p>
      </div>
    )

  function chooseMode(next: Mode) {
    setMode(next)
    onModeChange?.(next)
    setPassword('')
    setShowPassword(false)
    setError('')
    setMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!config || working) return
    setError('')
    setMessage('')
    setWorking(true)
    try {
      if (mode === 'recover') {
        await requestPasswordRecovery(config, email)
        setMessage('Se este e-mail tiver uma conta, receberás instruções para recuperar o acesso.')
        setMode('signin')
        setShowPassword(false)
      } else if (mode === 'signup') {
        if (password.length < 10)
          throw new Error('Escolhe uma palavra-passe com pelo menos 10 caracteres.')
        const result = await createAccount(config, email, password)
        if (result === 'confirm-email') {
          setMessage('Verifica o teu e-mail e confirma a conta antes de entrar.')
          setMode('signin')
          setShowPassword(false)
        } else {
          const created = readAuthSession()
          setSession(created)
          if (created) onAuthenticated?.(created)
          setMessage('Conta criada e autenticada.')
        }
      } else {
        const current = await signIn(config, email, password)
        setSession(current)
        onAuthenticated?.(current)
        setMessage('Entraste na tua conta.')
      }
      setPassword('')
    } catch (caught) {
      if (caught instanceof AccountExistsError && mode === 'signup') {
        // Criar conta nunca altera uma conta existente: leva a pessoa para «Entrar», com o e-mail
        // já preenchido, e deixa a recuperação da palavra-passe à vista.
        chooseMode('signin')
        setMessage(
          'Este e-mail já tem uma conta, por isso não criámos outra. Entra com a palavra-passe que já tinhas. Se a esqueceste, recupera-a em «Esqueci a palavra-passe».',
        )
        return
      }
      setError(caught instanceof Error ? caught.message : 'Ocorreu um erro.')
    } finally {
      setWorking(false)
    }
  }

  async function handleLogout() {
    if (!config || working) return
    setWorking(true)
    setError('')
    setMessage('')
    try {
      // signOut limpa a sessão local imediatamente; a chamada ao servidor
      // pode demorar. Não deixamos dados financeiros visíveis à espera da rede.
      const remoteLogout = signOut(config)
      setSession(null)
      window.dispatchEvent(new Event('evermetical:account-changed'))
      await remoteLogout
      setMessage('Sessão terminada. O orçamento local não foi apagado.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      {session ? (
        <>
          <div className="flex items-start gap-3">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              aria-hidden="true"
            >
              <CheckCircle2 size={21} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-semibold">Conta autenticada</span>
              <span className="break-all text-muted">
                {session.user.email || 'E-mail confirmado no servidor'}
              </span>
            </span>
          </div>
          <p className="text-muted">Os teus dados ficam separados dos de outras contas.</p>
          <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
            <button
              type="button"
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary"
              disabled={working}
              onClick={() => {
                void getFreshSession(config).then((value) => setSession(value))
              }}
            >
              <RefreshCw size={17} aria-hidden="true" />
              Actualizar sessão
            </button>
            <button
              type="button"
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-danger focus-visible:outline-2 focus-visible:outline-primary"
              disabled={working}
              onClick={() => void handleLogout()}
            >
              <LogOut size={17} aria-hidden="true" />
              Terminar sessão online
            </button>
          </div>
        </>
      ) : (
        <>
          {hideTitle ? null : (
            <h2 className="text-lg font-bold">
              {mode === 'signup'
                ? 'Criar conta'
                : mode === 'signin'
                  ? 'Entrar'
                  : 'Recuperar acesso'}
            </h2>
          )}
          <p className="text-muted">
            {mode === 'signin'
              ? 'Bem-vindo de volta. Entra com o teu e-mail e palavra-passe.'
              : mode === 'signup'
                ? 'Só precisas de um e-mail e uma palavra-passe para começar.'
                : 'Vamos enviar um e-mail com instruções para recuperares o acesso.'}
          </p>
          <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-semibold">
              E-mail
              <input
                className={inputClass}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            {mode !== 'recover' && (
              <div className="flex flex-col gap-1">
                <label htmlFor="evermetical-auth-password" className="font-semibold">
                  Palavra-passe
                </label>
                <div className="flex items-center rounded-xl border border-border bg-background focus-within:border-primary">
                  <input
                    id="evermetical-auth-password"
                    className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-text focus:outline-none"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' ? 10 : 1}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((value) => !value)}
                    className="flex size-11 items-center justify-center rounded-r-xl text-muted focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {showPassword ? (
                      <EyeOff size={19} aria-hidden="true" />
                    ) : (
                      <Eye size={19} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {mode === 'signup' && (
                  <p className="text-caption text-muted">
                    Usa pelo menos 10 caracteres. Não partilhes a tua palavra-passe.
                  </p>
                )}
              </div>
            )}
            <Button type="submit" disabled={working}>
              {working
                ? 'Aguarda…'
                : mode === 'signin'
                  ? 'Entrar'
                  : mode === 'signup'
                    ? 'Criar conta'
                    : 'Enviar instruções'}
            </Button>
          </form>
          {mode === 'recover' ? (
            <button
              type="button"
              className="min-h-11 self-start text-sm font-semibold text-primary"
              onClick={() => chooseMode('signin')}
            >
              Voltar ao login
            </button>
          ) : (
            <div className="flex flex-col items-start">
              {mode === 'signin' ? (
                <button
                  type="button"
                  className="min-h-11 text-sm font-semibold text-primary"
                  onClick={() => chooseMode('recover')}
                >
                  Esqueci a palavra-passe
                </button>
              ) : null}
              <button
                type="button"
                className="min-h-11 text-sm font-semibold text-primary"
                onClick={() => chooseMode(mode === 'signin' ? 'signup' : 'signin')}
              >
                {mode === 'signin' ? 'Ainda não tenho conta' : 'Já tenho conta'}
              </button>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-muted">
          {message}
        </p>
      )}
      {!hidePreview && !session && (
        <p className="text-caption text-muted">
          A cópia online é opcional e protegida por um código de recuperação.
        </p>
      )}
    </div>
  )
}
