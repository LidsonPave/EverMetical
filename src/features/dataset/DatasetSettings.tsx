import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { Button } from '../../components/ui/Button'
import { createDatabase } from '../../data/db/database'
import type { ExportedBackup } from '../../domain/services/backupService'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { isValidPin } from '../../domain/security/pin'
import { configuredAuth, readAuthSession, validateRemoteSession } from '../auth/supabaseAuth'
import { biometricsSupported, verifyBiometrics } from '../security/biometrics'
import { fetchCloudVault } from '../sync/cloudVaultService'
import { useActiveDataset } from './activeDataset'
import { discoverDatasets, probeDataset } from './datasetProbe'
import {
  accountDatasetName,
  isAccountDataset,
  LOCAL_DATASET,
  type DatasetInfo,
} from './datasetResolver'
import { readPrevious } from './linkJournal'
import {
  linkLocalDataToAccount,
  withLinkLock,
  type BiometricOutcome,
  type LinkFailure,
  type PinChoice,
} from './linkService'
import { switchDataset } from './switchDataset'

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'

function label(name: string): string {
  return isAccountDataset(name)
    ? `Dados de uma conta (final ${name.slice(-6)})`
    : 'Dados só neste telemóvel (sem conta)'
}

function failureText(failure: LinkFailure): string {
  switch (failure.reason) {
    case 'vault-exists':
    case 'target-not-empty':
      return 'A conta já tem dados. Não vamos misturar nem substituir nada.'
    case 'source-empty':
      return 'Estes dados ainda não têm nada para ligar.'
    case 'source-not-exportable':
      return 'Não foi possível criar uma cópia de segurança fiável destes dados. Nada foi alterado.'
    case 'pin-required':
      return 'Escolhe se manténs o PIN actual ou defines outro.'
    case 'pin-invalid':
      return 'O PIN tem de ter 4 a 6 números.'
    case 'pin-wrong':
      return failure.waitSeconds > 0
        ? `PIN errado. Espera ${failure.waitSeconds} segundos antes de tentares outra vez. Nada foi alterado.`
        : 'PIN errado. Nada foi alterado.'
    case 'backup-not-saved':
      return 'Cancelaste antes de guardar a cópia de segurança. Nada foi alterado.'
    case 'copy-failed':
      return 'Não foi possível copiar os dados (talvez falte espaço). Nada foi alterado: os teus dados originais continuam como estavam.'
    case 'verify-failed':
      return 'A cópia não passou na verificação e foi desfeita. Os teus dados originais continuam como estavam.'
  }
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'blocked'; message: string }
  | { kind: 'form' }
  | { kind: 'working' }
  | { kind: 'backup'; file: ExportedBackup }
  | { kind: 'failed'; message: string }
  | { kind: 'done'; biometric: BiometricOutcome }

function BackupStep({
  file,
  onContinue,
  onCancel,
}: {
  file: ExportedBackup
  onContinue: () => void
  onCancel: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let blobUrl: string
    try {
      blobUrl = URL.createObjectURL(new Blob([file.text], { type: 'application/json' }))
    } catch {
      return
    }
    setUrl(blobUrl)
    return () => URL.revokeObjectURL(blobUrl)
  }, [file])
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-background p-3">
      <p role="status" className="text-sm">
        <strong>Cópia de segurança pronta e verificada.</strong> Guarda o ficheiro fora do telemóvel
        antes de continuares. Só depois avançamos.
      </p>
      {url ? (
        <a
          href={url}
          download={file.fileName}
          className="flex min-h-12 items-center justify-center rounded-2xl bg-primary px-4 font-semibold text-on-accent"
        >
          Guardar ficheiro
        </a>
      ) : null}
      <Button onClick={onContinue}>Já guardei, continuar</Button>
      <Button variant="text" onClick={onCancel}>
        Cancelar
      </Button>
    </div>
  )
}

function LinkPanel({
  context,
  sourceName,
  accountUid,
}: {
  context: ServiceContext
  sourceName: string
  accountUid: string
}) {
  const { settings } = useSettings()
  const hasPin = settings.pinEnabled && settings.pin !== undefined
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [pinMode, setPinMode] = useState<'keep' | 'new'>('keep')
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [newPinAgain, setNewPinAgain] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const backupDecision = useRef<{ resolve: () => void; reject: (reason: Error) => void } | null>(
    null,
  )
  const targetName = accountDatasetName(accountUid)

  async function start() {
    setPhase({ kind: 'checking' })
    try {
      const config = configuredAuth()
      const session = config ? await validateRemoteSession(config) : null
      if (!config || !session || session.user.id !== accountUid) {
        setPhase({ kind: 'blocked', message: 'A conta não está ligada. Entra novamente na conta.' })
        return
      }
      const vault = await fetchCloudVault(config, session)
      const target = await probeDataset(targetName)
      if (vault || target?.hasData || target?.unreadable) {
        setPhase({
          kind: 'blocked',
          message:
            'Esta conta já tem dados. Para não perder nem misturar nada, não ligamos automaticamente. Podes abrir os dados da conta ou continuar com os dados deste telemóvel sem sincronizar.',
        })
        return
      }
      setPhase({ kind: 'form' })
    } catch {
      setPhase({
        kind: 'blocked',
        message:
          'Precisamos de Internet para confirmar que a conta não tem dados. Nada foi alterado; tenta outra vez quando tiveres ligação.',
      })
    }
  }

  async function submit() {
    setFormError(null)
    let pin: PinChoice = { kind: 'none' }
    if (hasPin) {
      if (pinMode === 'keep') {
        if (!currentPin) {
          setFormError('Escreve o teu PIN actual.')
          return
        }
        pin = { kind: 'keep', currentPin }
      } else {
        if (!isValidPin(newPin)) {
          setFormError('O PIN tem de ter 4 a 6 números.')
          return
        }
        if (newPin !== newPinAgain) {
          setFormError('Os dois PIN não são iguais.')
          return
        }
        pin = { kind: 'new', pin: newPin }
      }
    }
    setPhase({ kind: 'working' })
    const targetDatabase = createDatabase(targetName)
    try {
      const outcome = await withLinkLock(() =>
        linkLocalDataToAccount({
          source: context,
          target: { ...context, database: targetDatabase },
          sourceName,
          targetName,
          pin,
          cloudVaultExists: false,
          ...(settings.biometricCredentialId && biometricsSupported()
            ? {
                biometric: {
                  credentialId: settings.biometricCredentialId,
                  verify: () => verifyBiometrics(settings.biometricCredentialId ?? ''),
                },
              }
            : {}),
          onBackup: (file) =>
            new Promise<void>((resolve, reject) => {
              backupDecision.current = { resolve, reject }
              setPhase({ kind: 'backup', file })
            }),
        }),
      )
      if (outcome === 'busy') {
        setPhase({ kind: 'failed', message: 'Já há uma ligação em curso noutra janela da app.' })
      } else if (outcome.ok) {
        setPhase({ kind: 'done', biometric: outcome.biometric })
      } else {
        setPhase({ kind: 'failed', message: failureText(outcome) })
      }
    } catch {
      setPhase({
        kind: 'failed',
        message:
          'A ligação foi interrompida. Os teus dados originais continuam como estavam; podes tentar outra vez.',
      })
    } finally {
      targetDatabase.close()
      setCurrentPin('')
      setNewPin('')
      setNewPinAgain('')
    }
  }

  if (phase.kind === 'idle') {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          Entraste numa conta. Podes ligar estes dados à conta para os guardares online e usares
          noutro aparelho. Antes de copiar, fazemos uma cópia de segurança e verificamos tudo. Os
          dados deste telemóvel nunca são apagados.
        </p>
        <Button onClick={() => void start()}>Ligar os meus dados à conta</Button>
      </div>
    )
  }
  if (phase.kind === 'checking' || phase.kind === 'working') {
    return (
      <p role="status" className="text-sm">
        {phase.kind === 'checking' ? 'A confirmar que a conta está vazia…' : 'A ligar os dados…'}
      </p>
    )
  }
  if (phase.kind === 'blocked' || phase.kind === 'failed') {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="text-sm">
          {phase.message}
        </p>
        <Button variant="text" onClick={() => setPhase({ kind: 'idle' })}>
          Voltar
        </Button>
      </div>
    )
  }
  if (phase.kind === 'backup') {
    return (
      <BackupStep
        file={phase.file}
        onContinue={() => {
          setPhase({ kind: 'working' })
          backupDecision.current?.resolve()
        }}
        onCancel={() => {
          setPhase({ kind: 'working' })
          backupDecision.current?.reject(new Error('cancelado'))
        }}
      />
    )
  }
  if (phase.kind === 'done') {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-sm">
          <strong>Ligação concluída e verificada.</strong> Os dados originais continuam neste
          telemóvel. Depois de reiniciar, activa a cópia online em «Os teus dados».
        </p>
        {phase.biometric === 'reused' ? (
          <p className="text-sm text-muted">
            A impressão digital foi confirmada e continua activa nos dados da conta.
          </p>
        ) : null}
        {phase.biometric === 'needs-registration' ? (
          <p className="text-sm text-muted">
            A impressão digital não foi confirmada agora, por isso não foi transferida. O teu PIN
            continua a proteger os dados da conta. Para voltares a usar a impressão digital,
            activa-a em Configurações → Segurança. Não reduz a segurança: serve só para confirmar
            que és tu.
          </p>
        ) : null}
        <Button onClick={() => window.location.reload()}>Abrir os dados da conta</Button>
      </div>
    )
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {hasPin ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">PIN dos dados ligados</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="pin-mode"
              checked={pinMode === 'keep'}
              onChange={() => setPinMode('keep')}
            />
            Manter o meu PIN actual
          </label>
          {pinMode === 'keep' ? (
            <input
              aria-label="PIN actual"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              className={INPUT_CLASS}
              value={currentPin}
              onChange={(event) => setCurrentPin(event.target.value)}
            />
          ) : null}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="pin-mode"
              checked={pinMode === 'new'}
              onChange={() => setPinMode('new')}
            />
            Definir outro PIN
          </label>
          {pinMode === 'new' ? (
            <>
              <input
                aria-label="PIN novo"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                className={INPUT_CLASS}
                value={newPin}
                onChange={(event) => setNewPin(event.target.value)}
              />
              <input
                aria-label="Repetir PIN novo"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                className={INPUT_CLASS}
                value={newPinAgain}
                onChange={(event) => setNewPinAgain(event.target.value)}
              />
            </>
          ) : null}
          <p className="text-sm text-muted">
            O PIN nunca vai para a nuvem. A impressão digital, se a tiveres, é confirmada de novo no
            telemóvel depois da ligação.
          </p>
        </fieldset>
      ) : null}
      {formError ? (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      ) : null}
      <Button type="submit">Fazer cópia e ligar</Button>
      <Button variant="text" onClick={() => setPhase({ kind: 'idle' })}>
        Cancelar
      </Button>
    </form>
  )
}

/** «Dados neste telemóvel»: o que está aberto, outros conjuntos de dados e a ligação à conta. */
export function DatasetSettings({ context = defaultContext }: { context?: ServiceContext }) {
  const active = useActiveDataset()
  const [others, setOthers] = useState<DatasetInfo[]>([])
  const [session] = useState(() => readAuthSession())
  const previous = readPrevious()

  useEffect(() => {
    let alive = true
    void discoverDatasets().then(
      ({ infos }) => {
        if (alive)
          setOthers(
            infos.filter((info) => info.name !== active && (info.hasData || info.unreadable)),
          )
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [active])

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Estão abertos: <strong>{label(active)}</strong>.
      </p>
      {active === LOCAL_DATASET && session ? (
        <LinkPanel context={context} sourceName={active} accountUid={session.user.id} />
      ) : null}
      {previous && previous !== active && isAccountDataset(active) ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            Estes dados vieram de uma ligação. Se quiseres, voltas a abrir os dados originais, que
            continuam neste telemóvel. Nada é apagado.
          </p>
          <Button
            variant="text"
            className="border border-primary"
            onClick={() => switchDataset(previous)}
          >
            Desfazer ligação
          </Button>
        </div>
      ) : null}
      {others.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {others.map((info) => (
            <li key={info.name} className="flex flex-col gap-2 rounded-xl bg-background p-3">
              <p className="text-sm font-semibold">{label(info.name)}</p>
              <p className="text-sm text-muted">
                {info.hasPin ? 'Protegido por PIN.' : 'Sem PIN.'}
              </p>
              <Button
                variant="text"
                className="border border-primary"
                onClick={() => switchDataset(info.name)}
              >
                Abrir estes dados
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
