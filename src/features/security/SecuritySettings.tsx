import { useEffect, useState } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import {
  checkPin,
  DEFAULT_LOCK_DELAY,
  disablePin,
  setBiometricCredential,
  setLockDelay,
  setPin,
} from '../../domain/services/securityService'
import { isValidPin, PIN_MAX_LENGTH } from '../../domain/security/pin'
import { pauseAutoLock } from './autoLockPause'
import { biometricsAvailable, registerBiometrics, verifyBiometrics } from './biometrics'
import { EraseAllData } from './EraseAllData'

const INPUT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 text-lg tracking-[0.3em] focus:border-primary focus:outline-none'

const DELAY_OPTIONS = [
  { seconds: 0, label: 'Imediatamente' },
  { seconds: 60, label: 'Após 1 minuto' },
  { seconds: 300, label: 'Após 5 minutos' },
] as const

type Panel = 'create' | 'change' | 'disable' | null

function PinField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_MAX_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
        className={INPUT_CLASS}
      />
    </div>
  )
}

interface PinFormProps {
  /** Pedir o PIN actual (mudar ou desligar). */
  askCurrent: boolean
  /** Pedir o PIN novo duas vezes (criar ou mudar). */
  askNew: boolean
  submitLabel: string
  danger?: boolean
  context: ServiceContext
  onCancel: () => void
  onSubmit: (newPin: string) => Promise<unknown>
  /** Alternativa a escrever o PIN actual (impressão digital). */
  onForgotCurrent?: () => Promise<boolean>
}

function PinForm({
  askCurrent,
  askNew,
  submitLabel,
  danger = false,
  context,
  onCancel,
  onSubmit,
  onForgotCurrent,
}: PinFormProps) {
  const [current, setCurrent] = useState('')
  const [skipCurrent, setSkipCurrent] = useState(false)
  const [pin, setPinText] = useState('')
  const [repeat, setRepeat] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const needCurrent = askCurrent && !skipCurrent

  const submit = async () => {
    setError(null)
    if (needCurrent && !isValidPin(current)) {
      setError('Escreve o teu PIN actual.')
      return
    }
    if (askNew && !isValidPin(pin)) {
      setError('O PIN novo tem de ter 4 a 6 números.')
      return
    }
    if (askNew && pin !== repeat) {
      setError('Os dois PINs novos não são iguais.')
      return
    }
    setSaving(true)
    try {
      if (needCurrent) {
        const result = await checkPin(current, context)
        if (!result.ok) {
          setError(
            result.waitSeconds > 0
              ? `Muitas tentativas erradas. Tenta de novo daqui a ${result.waitSeconds} s.`
              : 'O PIN actual está errado.',
          )
          setSaving(false)
          return
        }
      }
      await onSubmit(pin)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  return (
    <form
      noValidate
      data-hide-add-button
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      className="flex flex-col gap-3 rounded-xl bg-background p-3"
    >
      {needCurrent ? (
        <PinField id="pin-actual" label="PIN actual" value={current} onChange={setCurrent} />
      ) : null}
      {needCurrent && onForgotCurrent ? (
        <button
          type="button"
          onClick={() => {
            void onForgotCurrent().then((ok) => {
              if (ok) setSkipCurrent(true)
              else setError('A impressão digital não foi confirmada.')
            })
          }}
          className="min-h-11 self-start text-sm font-semibold text-primary"
        >
          Esqueci o PIN actual — usar impressão digital
        </button>
      ) : null}
      {askNew ? (
        <>
          <PinField
            id="pin-novo"
            label="Novo PIN (4 a 6 números)"
            value={pin}
            onChange={setPinText}
          />
          <PinField
            id="pin-repetir"
            label="Repete o novo PIN"
            value={repeat}
            onChange={setRepeat}
          />
        </>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

/** Segurança nas Configurações (D55): PIN, impressão digital e quando bloquear. */
export function SecuritySettings({ context = defaultContext }: { context?: ServiceContext }) {
  const { settings, reload } = useSettings()
  const [panel, setPanel] = useState<Panel>(null)
  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enabled = settings.pinEnabled
  const bioOn = settings.biometricCredentialId !== undefined
  const delay = settings.lockAfterSeconds ?? DEFAULT_LOCK_DELAY

  useEffect(() => {
    let active = true
    void biometricsAvailable().then((value) => {
      if (active) setBioAvailable(value)
    })
    return () => {
      active = false
    }
  }, [])

  const done = () => {
    setPanel(null)
    reload()
  }

  const run = async (operation: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await operation()
      reload()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
    } finally {
      setBusy(false)
    }
  }

  const toggleBiometrics = () =>
    run(async () => {
      if (bioOn) {
        await setBiometricCredential(null, context)
        return
      }
      pauseAutoLock()
      let id: string
      try {
        id = await registerBiometrics(settings.displayName ?? '')
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === 'NotAllowedError') {
          throw new Error('Não foi confirmado. Tenta outra vez quando quiseres.', {
            cause: caught,
          })
        }
        throw new Error('Este telemóvel não deixou usar a impressão digital.', { cause: caught })
      }
      await setBiometricCredential(id, context)
    })

  const confirmWithBiometrics = settings.biometricCredentialId
    ? () => {
        pauseAutoLock()
        return verifyBiometrics(settings.biometricCredentialId ?? '')
      }
    : undefined

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="flex grow flex-col">
            <span className="font-semibold">Bloqueio com PIN</span>
            <span className="text-sm text-muted">
              {enabled
                ? 'Ligado ✓ · a app pede o PIN ao abrir.'
                : 'Pede um PIN (ou a impressão digital) para abrir a app.'}
            </span>
          </span>
        </div>

        {panel === 'create' ? (
          <PinForm
            askCurrent={false}
            askNew
            submitLabel="Criar PIN"
            context={context}
            onCancel={() => setPanel(null)}
            onSubmit={async (pin) => {
              await setPin(pin, context)
              done()
            }}
          />
        ) : panel === 'change' ? (
          <PinForm
            askCurrent
            askNew
            submitLabel="Guardar PIN"
            context={context}
            onCancel={() => setPanel(null)}
            onForgotCurrent={confirmWithBiometrics}
            onSubmit={async (pin) => {
              await setPin(pin, context)
              done()
            }}
          />
        ) : panel === 'disable' ? (
          <PinForm
            askCurrent
            askNew={false}
            submitLabel="Desligar"
            danger
            context={context}
            onCancel={() => setPanel(null)}
            onForgotCurrent={confirmWithBiometrics}
            onSubmit={async () => {
              await disablePin(context)
              done()
            }}
          />
        ) : enabled ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="text"
              className="border border-primary"
              onClick={() => setPanel('change')}
            >
              Mudar PIN
            </Button>
            <Button variant="dangerText" onClick={() => setPanel('disable')}>
              Desligar
            </Button>
          </div>
        ) : (
          <Button onClick={() => setPanel('create')}>Criar PIN</Button>
        )}
      </div>

      {enabled ? (
        <>
          <div className="flex items-center gap-3 border-t border-border pt-4">
            <span className="flex grow flex-col">
              <span id="biometria-titulo" className="font-semibold">
                Desbloquear com impressão digital
              </span>
              <span className="text-sm text-muted">
                {bioAvailable === false
                  ? 'Não dá neste telemóvel ou neste endereço (precisa de https).'
                  : 'Impressão digital ou o código do telemóvel, como no WhatsApp.'}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={bioOn}
              aria-labelledby="biometria-titulo"
              disabled={busy || (!bioOn && bioAvailable !== true)}
              onClick={() => void toggleBiometrics()}
              className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
                bioOn ? 'bg-primary' : 'bg-border'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-1 size-6 rounded-full bg-surface shadow transition-all ${
                  bioOn ? 'left-7' : 'left-1'
                }`}
              />
            </button>
          </div>

          <fieldset className="flex flex-col gap-2 border-t border-border pt-4">
            <legend className="float-left mb-2 font-semibold">Bloquear quando sais da app</legend>
            <div className="clear-both flex flex-wrap gap-2">
              {DELAY_OPTIONS.map((option) => (
                <Chip
                  key={option.seconds}
                  selected={delay === option.seconds}
                  onClick={() => {
                    if (!busy) void run(() => setLockDelay(option.seconds, context))
                  }}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </fieldset>
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** "Apagar todos os dados" nas Configurações (D54). */
export function EraseAllRow({ context = defaultContext }: { context?: ServiceContext }) {
  const { reload } = useSettings()
  const [open, setOpen] = useState(false)
  if (open) {
    return (
      <EraseAllData
        context={context}
        onCancel={() => setOpen(false)}
        onErased={() => {
          setOpen(false)
          reload()
        }}
      />
    )
  }
  return (
    <div className="flex items-center gap-3">
      <span className="flex grow flex-col">
        <span className="font-semibold">Apagar todos os dados</span>
        <span className="text-sm text-muted">Para começar do zero neste telemóvel.</span>
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-danger focus-visible:outline-2 focus-visible:outline-primary"
      >
        Apagar
      </button>
    </div>
  )
}
