import { useEffect, useState } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { Button } from '../../components/ui/Button'
import { BACKUP_PASSWORD_MIN_LENGTH } from '../../domain/backup/backupCrypto'
import type { BackupFile, BackupSummary } from '../../domain/backup/backupFormat'
import { formatDayLabel, toLocalDate } from '../../domain/dates'
import {
  exportBackup,
  openBackup,
  restoreBackup,
  type ExportedBackup,
} from '../../domain/services/backupService'
import { defaultContext, todayOf, type ServiceContext } from '../../domain/services/context'
import { pauseAutoLock } from '../security/autoLockPause'

const INPUT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'
const LINK_BUTTON =
  'flex min-h-12 items-center justify-center rounded-2xl px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

type Panel =
  | { kind: 'export' }
  | { kind: 'exported'; file: ExportedBackup }
  | { kind: 'password'; text: string }
  | { kind: 'confirm'; backup: BackupFile; summary: BackupSummary }
  | null

function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Não foi possível ler o ficheiro.'))
    reader.readAsText(file)
  })
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** Ficheiro pronto: guardar (descarregar) ou partilhar (WhatsApp, Drive, e-mail…). */
function ExportedActions({ file, onDone }: { file: ExportedBackup; onDone: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const shareFile =
    typeof File === 'function'
      ? new File([file.text], file.fileName, { type: 'application/json' })
      : null
  const canShare =
    shareFile !== null &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [shareFile] })

  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return
    let blobUrl: string
    try {
      blobUrl = URL.createObjectURL(new Blob([file.text], { type: 'application/json' }))
    } catch {
      // Sem link de descarga (ex.: ambiente de testes); "Enviar para…" continua disponível.
      return
    }
    setUrl(blobUrl)
    return () => URL.revokeObjectURL(blobUrl)
  }, [file])

  return (
    <div data-hide-add-button className="flex flex-col gap-3 rounded-xl bg-background p-3">
      <p role="status" className="text-sm">
        <strong>Cópia pronta.</strong> Guarda o ficheiro num sítio fora do telemóvel (Google Drive,
        e-mail ou WhatsApp para ti próprio): se perderes o telemóvel, é com ele que recuperas tudo.
      </p>
      {url ? (
        <a
          href={url}
          download={file.fileName}
          className={`${LINK_BUTTON} bg-primary text-on-accent`}
        >
          Guardar ficheiro
        </a>
      ) : null}
      {canShare && shareFile ? (
        <Button
          variant="text"
          className="border border-primary"
          onClick={() => {
            pauseAutoLock()
            navigator.share({ files: [shareFile], title: 'Cópia do EverMetical' }).catch(() => {
              // Cancelar a partilha não é um erro.
            })
          }}
        >
          Enviar para…
        </Button>
      ) : null}
      <Button variant="text" onClick={onDone}>
        Fechar
      </Button>
    </div>
  )
}

/** Cópia de segurança nas Configurações (D56): fazer e restaurar. */
export function BackupSettings({ context = defaultContext }: { context?: ServiceContext }) {
  const { settings, reload } = useSettings()
  const [panel, setPanel] = useState<Panel>(null)
  const [protect, setProtect] = useState(false)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const today = todayOf(context)

  const run = async (operation: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await operation()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível concluir.')
    } finally {
      setBusy(false)
    }
  }

  const create = () =>
    run(async () => {
      if (protect && password.length < BACKUP_PASSWORD_MIN_LENGTH) {
        throw new Error(
          `A palavra-passe tem de ter pelo menos ${BACKUP_PASSWORD_MIN_LENGTH} caracteres.`,
        )
      }
      if (protect && password !== repeat) {
        throw new Error('As duas palavras-passe não são iguais.')
      }
      const file = await exportBackup(protect ? { password } : {}, context)
      setPassword('')
      setRepeat('')
      setPanel({ kind: 'exported', file })
      reload()
    })

  const open = (text: string, withPassword: string | null) =>
    run(async () => {
      const opened = await openBackup(text, withPassword, context)
      setPassword('')
      setPanel(
        opened.status === 'needsPassword'
          ? { kind: 'password', text }
          : { kind: 'confirm', backup: opened.backup, summary: opened.summary },
      )
    })

  const last = settings.lastBackupAt
    ? formatDayLabel(toLocalDate(new Date(settings.lastBackupAt)), today)
    : null

  return (
    <div className="flex flex-col gap-3">
      <span className="flex flex-col">
        <span className="font-semibold">Cópia de segurança</span>
        <span className="text-sm text-muted">
          {last
            ? `Última cópia: ${last}.`
            : 'Ainda não fizeste nenhuma cópia. Os dados só existem neste telemóvel.'}
        </span>
      </span>

      {panel?.kind === 'export' ? (
        <form
          noValidate
          data-hide-add-button
          onSubmit={(event) => {
            event.preventDefault()
            void create()
          }}
          className="flex flex-col gap-3 rounded-xl bg-background p-3"
        >
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={protect}
              onChange={(event) => setProtect(event.target.checked)}
              className="size-5 accent-primary"
            />
            <span className="font-semibold">Proteger com palavra-passe</span>
          </label>
          {protect ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="copia-senha" className="text-sm font-semibold">
                  Palavra-passe (pelo menos {BACKUP_PASSWORD_MIN_LENGTH} caracteres)
                </label>
                <input
                  id="copia-senha"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="copia-senha-repetir" className="text-sm font-semibold">
                  Repete a palavra-passe
                </label>
                <input
                  id="copia-senha-repetir"
                  type="password"
                  autoComplete="new-password"
                  value={repeat}
                  onChange={(event) => setRepeat(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <p className="text-sm text-warning">
                Se esqueceres a palavra-passe, a cópia não abre. Ninguém a consegue recuperar.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              Sem palavra-passe, quem tiver o ficheiro consegue ler os teus dados.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="text" onClick={() => setPanel(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'A criar…' : 'Criar cópia'}
            </Button>
          </div>
        </form>
      ) : panel?.kind === 'exported' ? (
        <ExportedActions file={panel.file} onDone={() => setPanel(null)} />
      ) : panel?.kind === 'password' ? (
        <form
          noValidate
          data-hide-add-button
          onSubmit={(event) => {
            event.preventDefault()
            void open(panel.text, password)
          }}
          className="flex flex-col gap-3 rounded-xl bg-background p-3"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="copia-abrir-senha" className="text-sm font-semibold">
              Esta cópia tem palavra-passe
            </label>
            <input
              id="copia-abrir-senha"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="text" onClick={() => setPanel(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || password.length === 0}>
              Abrir cópia
            </Button>
          </div>
        </form>
      ) : panel?.kind === 'confirm' ? (
        <div data-hide-add-button className="flex flex-col gap-3 rounded-xl bg-background p-3">
          <p className="text-sm">
            Cópia de{' '}
            <strong>
              {formatDayLabel(toLocalDate(new Date(panel.summary.exportedAt)), today)}
            </strong>
            : {plural(panel.summary.accounts, 'conta', 'contas')},{' '}
            {plural(panel.summary.transactions, 'movimento', 'movimentos')},{' '}
            {plural(panel.summary.debts, 'dívida', 'dívidas')} e{' '}
            {plural(panel.summary.xitiqueGroups, 'grupo de Xitique', 'grupos de Xitique')}.
          </p>
          <p className="text-sm text-warning">
            Os dados actuais deste telemóvel são substituídos pelos da cópia. O teu PIN mantém-se.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="text" onClick={() => setPanel(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await restoreBackup(panel.backup, context)
                  window.location.hash = '#/'
                  setPanel(null)
                  reload()
                })
              }
            >
              Restaurar
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => setPanel({ kind: 'export' })}>Fazer cópia</Button>
          <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border border-primary px-4 font-semibold text-primary focus-within:outline-2 focus-within:outline-primary">
            Restaurar
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onClick={() => pauseAutoLock()}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void run(async () => open(await readFileText(file), null))
              }}
            />
          </label>
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
