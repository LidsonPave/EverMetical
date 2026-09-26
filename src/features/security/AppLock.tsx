import { ChevronLeft, Lock } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { Button } from '../../components/ui/Button'
import type { AppSettings } from '../../domain/models/settings'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import {
  checkPin,
  DEFAULT_LOCK_DELAY,
  pinWaitSeconds,
} from '../../domain/services/securityService'
import { consumeAutoLockPause } from './autoLockPause'
import { biometricsSupported, verifyBiometrics } from './biometrics'
import { EraseAllData } from './EraseAllData'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const
const KEY_CLASS =
  'flex size-16 items-center justify-center rounded-full bg-on-petrol/10 text-2xl font-semibold focus-visible:outline-2 focus-visible:outline-highlight disabled:opacity-40'
const LINK_CLASS =
  'min-h-11 rounded-xl px-2 text-sm font-semibold text-on-petrol focus-visible:outline-2 focus-visible:outline-highlight'

interface LockScreenProps {
  settings: AppSettings
  context: ServiceContext
  onUnlock: () => void
  onErased: () => void
}

/**
 * Ecrã de bloqueio (D55), como no WhatsApp: abre logo a janela do telemóvel (impressão digital ou
 * o código do telemóvel); tocar fora fecha-a e fica o botão Desbloquear; "PIN" em baixo à esquerda
 * abre o teclado do PIN da app.
 */
export function LockScreen({ settings, context, onUnlock, onErased }: LockScreenProps) {
  const credentialId = settings.biometricCredentialId
  const canUseBiometrics = credentialId !== undefined && biometricsSupported()
  const pinLength = settings.pin?.length ?? 4
  const [mode, setMode] = useState<'biometrics' | 'pin'>(canUseBiometrics ? 'biometrics' : 'pin')
  const [digits, setDigits] = useState('')
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [wait, setWait] = useState(() => pinWaitSeconds(settings, context.now()))
  const [forgot, setForgot] = useState(false)
  const autoPrompted = useRef(false)

  const askBiometrics = async () => {
    if (!credentialId) return
    setMessage(null)
    if (await verifyBiometrics(credentialId)) onUnlock()
  }

  // Abre a janela do telemóvel uma vez, logo ao mostrar o bloqueio.
  useEffect(() => {
    if (autoPrompted.current || mode !== 'biometrics' || !credentialId) return
    autoPrompted.current = true
    void verifyBiometrics(credentialId).then((ok) => {
      if (ok) onUnlock()
    })
  }, [mode, credentialId, onUnlock])

  const waiting = wait > 0
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setWait((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [waiting])

  const submit = async (pin: string) => {
    setChecking(true)
    const result = await checkPin(pin, context)
    setChecking(false)
    setDigits('')
    if (result.ok) {
      onUnlock()
      return
    }
    setWait(result.waitSeconds)
    setMessage(result.waitSeconds > 0 ? null : 'PIN errado. Tenta outra vez.')
  }

  const press = (key: string) => {
    if (checking || wait > 0 || digits.length >= pinLength) return
    const next = digits + key
    setDigits(next)
    setMessage(null)
    if (next.length === pinLength) void submit(next)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="EverMetical bloqueado"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-brand-petrol text-on-petrol"
    >
      <div className="mx-auto flex w-full max-w-sm grow flex-col items-center gap-6 px-6 pt-16 pb-6">
        <span className="flex size-16 items-center justify-center rounded-full bg-on-petrol/10">
          <Lock aria-hidden="true" size={30} className="text-highlight" />
        </span>
        <div className="text-center">
          <h1 className="text-2xl font-bold">EverMetical</h1>
          <p className="mt-1 text-on-petrol/80">
            {mode === 'pin' ? 'Escreve o teu PIN' : 'A app está bloqueada'}
          </p>
        </div>

        {forgot ? (
          <div className="flex w-full flex-col gap-3 rounded-2xl bg-surface p-4 text-text">
            <h2 className="font-semibold">Esqueceste o PIN?</h2>
            {canUseBiometrics ? (
              <>
                <p className="text-sm">
                  Entra com a impressão digital e depois cria um PIN novo em Configurações →
                  Segurança.
                </p>
                <Button onClick={() => void askBiometrics()}>Usar impressão digital</Button>
                <Button variant="text" onClick={() => setForgot(false)}>
                  Voltar
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm">
                  Não há servidor para recuperar o PIN: a única saída é apagar os dados desta app e
                  começar de novo.
                </p>
                <EraseAllData
                  context={context}
                  onCancel={() => setForgot(false)}
                  onErased={onErased}
                />
              </>
            )}
          </div>
        ) : mode === 'biometrics' ? (
          <div className="flex grow flex-col justify-center">
            <Button variant="highlight" onClick={() => void askBiometrics()}>
              Desbloquear
            </Button>
          </div>
        ) : (
          <>
            <div
              aria-live="polite"
              aria-label={`${digits.length} de ${pinLength} números`}
              className="flex gap-3"
            >
              {Array.from({ length: pinLength }, (_, index) => (
                <span
                  key={index}
                  className={`size-3.5 rounded-full border-2 border-on-petrol ${
                    index < digits.length ? 'bg-on-petrol' : ''
                  }`}
                />
              ))}
            </div>
            <p role="status" className="min-h-6 text-center text-sm font-medium text-highlight">
              {wait > 0
                ? `Muitas tentativas erradas. Tenta de novo daqui a ${wait} s.`
                : (message ?? '')}
            </p>
            <div className="grid grid-cols-3 gap-4">
              {KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={checking || wait > 0}
                  onClick={() => press(key)}
                  className={KEY_CLASS}
                >
                  {key}
                </button>
              ))}
              <span aria-hidden="true" />
              <button
                type="button"
                disabled={checking || wait > 0}
                onClick={() => press('0')}
                className={KEY_CLASS}
              >
                0
              </button>
              <button
                type="button"
                aria-label="Apagar"
                disabled={digits.length === 0}
                onClick={() => setDigits((value) => value.slice(0, -1))}
                className={KEY_CLASS}
              >
                <ChevronLeft aria-hidden="true" size={26} />
              </button>
            </div>
          </>
        )}
      </div>

      {forgot ? null : (
        <div className="mx-auto flex w-full max-w-sm items-center justify-between px-4 pb-6">
          {mode === 'biometrics' ? (
            <button type="button" onClick={() => setMode('pin')} className={LINK_CLASS}>
              PIN
            </button>
          ) : canUseBiometrics ? (
            <button
              type="button"
              onClick={() => {
                setMode('biometrics')
                void askBiometrics()
              }}
              className={LINK_CLASS}
            >
              Impressão digital
            </button>
          ) : (
            <span />
          )}
          {mode === 'pin' ? (
            <button type="button" onClick={() => setForgot(true)} className={LINK_CLASS}>
              Esqueci o PIN
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}

/**
 * Bloqueio da app (D55): com PIN ligado, bloqueia ao abrir e depois de algum tempo em segundo
 * plano. O conteúdo por baixo continua montado (não se perde o que estava a meio), mas fica inerte.
 */
export function AppLock({
  children,
  context = defaultContext,
}: {
  children: ReactNode
  context?: ServiceContext
}) {
  const { settings, reload } = useSettings()
  const enabled = settings.pinEnabled && settings.pin !== undefined
  const [lockedState, setLocked] = useState(enabled)
  const locked = enabled && lockedState
  const lockedRef = useRef(locked)
  lockedRef.current = locked
  const hiddenAt = useRef<number | null>(null)
  const delaySeconds = settings.lockAfterSeconds ?? DEFAULT_LOCK_DELAY

  useEffect(() => {
    if (!enabled) return
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (!lockedRef.current) hiddenAt.current = Date.now()
        return
      }
      const since = hiddenAt.current
      hiddenAt.current = null
      if (consumeAutoLockPause() || since === null) return
      if (Date.now() - since >= delaySeconds * 1000) setLocked(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [enabled, delaySeconds])

  const unlock = () => {
    setLocked(false)
    reload()
  }

  return (
    <>
      <div inert={locked} aria-hidden={locked ? true : undefined}>
        {children}
      </div>
      {locked ? (
        <LockScreen settings={settings} context={context} onUnlock={unlock} onErased={reload} />
      ) : null}
    </>
  )
}
