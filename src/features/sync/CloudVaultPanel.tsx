import { useEffect, useState } from 'react'
import { Cloud, CloudCheck, ShieldCheck } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import type { BackupFile, BackupSummary } from '../../domain/backup/backupFormat'
import { isEncryptedBackup } from '../../domain/backup/backupCrypto'
import { exportBackup, openBackup, restoreBackup } from '../../domain/services/backupService'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { useSettings } from '../../app/providers/SettingsContext'
import { router } from '../../app/router'
import { configuredAuth, readAuthSession, validateRemoteSession } from '../auth/supabaseAuth'
import {
  checkUploadRevision,
  fetchCloudVault,
  readVaultRevision,
  rememberVaultRevision,
  writeCloudVault,
} from './cloudVaultService'
import {
  enableAutoSync,
  getSyncState,
  isAutoSyncOn,
  recordManualSync,
  subscribeSync,
  turnOffAutoSync,
} from './autoSyncService'
import { backupFingerprint } from './autoSyncSnapshot'
import { compareBackups, type TableDifference } from './compareBackups'

type Preview = { backup: BackupFile; summary: BackupSummary; revision: number }
type ScreenMode = 'protect' | 'bring-data'

/**
 * Uma única acção normal: activar cópia cifrada automática.
 * Recuperação e acções manuais ficam disponíveis, mas fora do caminho principal.
 * A cifra e a resolução de conflitos continuam no mesmo serviço da v2.5.4.
 */
export function CloudVaultPanel({
  context = defaultContext,
  restoreOnly = false,
}: {
  context?: ServiceContext
  /** Primeiro acesso com cópia online: só recuperar, nunca enviar nem substituir a cópia existente. */
  restoreOnly?: boolean
}) {
  const config = configuredAuth()
  const { reload } = useSettings()
  const [secret, setSecret] = useState('')
  const [mode, setMode] = useState<ScreenMode>(restoreOnly ? 'bring-data' : 'protect')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [confirm, setConfirm] = useState('')
  const [comparison, setComparison] = useState<{
    revision: number
    differences: TableDifference[]
  } | null>(null)
  const [, refreshAuto] = useState(0)
  const userId = readAuthSession()?.user.id ?? ''
  const autoOn = userId ? isAutoSyncOn(userId) : false
  const syncState = userId ? getSyncState(userId) : null

  useEffect(() => subscribeSync(() => refreshAuto((value) => value + 1)), [])

  async function action(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await task()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível concluir.')
    } finally {
      setBusy(false)
    }
  }

  async function session() {
    if (!config) throw new Error('A ligação à conta não está configurada.')
    const account = await validateRemoteSession(config)
    if (!account) throw new Error('Entra novamente na tua conta para continuar.')
    if (context.database.name !== `evermetical-account-${account.user.id.toLowerCase()}`) {
      throw new Error('Este orçamento não pertence à conta iniciada. Operação cancelada.')
    }
    return account
  }

  function validateSecret() {
    if (secret.length < 12) throw new Error('O teu código precisa de pelo menos 12 caracteres.')
  }

  // Só para casos especiais: nunca substituir uma versão mais recente da nuvem.
  function send() {
    void action(async () => {
      validateSecret()
      const account = await session()
      const remote = await fetchCloudVault(config!, account)
      checkUploadRevision(readVaultRevision(account.user.id), remote?.revision ?? null)
      const encrypted = (await exportBackup({ password: secret }, context)).text
      if (!isEncryptedBackup(JSON.parse(encrypted) as unknown))
        throw new Error('A cópia não foi cifrada.')
      const opened = await openBackup(encrypted, secret, context)
      if (opened.status !== 'ready') throw new Error('Não foi possível verificar a cópia.')
      const revision = await writeCloudVault(config!, account, encrypted, remote?.revision ?? null)
      rememberVaultRevision(account.user.id, revision)
      await recordManualSync(
        account.user.id,
        revision,
        context,
        await backupFingerprint(opened.backup),
      )
      setSecret('')
      setPreview(null)
      setMessage('Cópia guardada na tua conta.')
    })
  }

  function download() {
    void action(async () => {
      validateSecret()
      const account = await session()
      const remote = await fetchCloudVault(config!, account)
      if (!remote) throw new Error('Ainda não encontrámos dados guardados nesta conta.')
      const parsed: unknown = JSON.parse(remote.ciphertext)
      if (!isEncryptedBackup(parsed)) throw new Error('A cópia guardada não é válida.')
      const opened = await openBackup(remote.ciphertext, secret, context)
      if (opened.status !== 'ready')
        throw new Error('Não conseguimos abrir os dados com este código.')
      setPreview({ backup: opened.backup, summary: opened.summary, revision: remote.revision })
      setMessage('Encontrámos os teus dados. Confirma antes de substituir os deste telemóvel.')
    })
  }

  /** Consultar diferenças sem recuperar nem enviar nada. Útil quando há conflito. */
  function compareVersions() {
    void action(async () => {
      validateSecret()
      const account = await session()
      const remote = await fetchCloudVault(config!, account)
      if (!remote) throw new Error('Ainda não há cópia online para comparar.')
      const cloud = await openBackup(remote.ciphertext, secret, context)
      if (cloud.status !== 'ready')
        throw new Error('Não foi possível abrir a cópia online com esse código.')
      const localText = (await exportBackup({ recordBackup: false }, context)).text
      const local = await openBackup(localText, null, context)
      if (local.status !== 'ready') throw new Error('Não foi possível ler a cópia local.')
      setComparison({
        revision: remote.revision,
        differences: compareBackups(local.backup, cloud.backup),
      })
      setMessage('Comparação concluída sem alterar qualquer dado.')
    })
  }

  function restore() {
    void action(async () => {
      if (!preview || confirm.trim() !== 'SUBSTITUIR')
        throw new Error('Escreve SUBSTITUIR para confirmar.')
      const account = await session()
      const remote = await fetchCloudVault(config!, account)
      if (!remote || remote.revision !== preview.revision)
        throw new Error('Os dados guardados mudaram. Procura novamente antes de continuar.')
      await restoreBackup(preview.backup, context)
      rememberVaultRevision(account.user.id, remote.revision)
      await recordManualSync(
        account.user.id,
        remote.revision,
        context,
        await backupFingerprint(preview.backup),
      )
      setPreview(null)
      setConfirm('')
      setSecret('')
      setMode('protect')
      reload()
      setMessage(
        'Os teus dados já estão neste telemóvel. Para manter a cópia actualizada, activa a protecção automática.',
      )
      void router.navigate('/', { replace: true })
    })
  }

  function activate() {
    void action(async () => {
      validateSecret()
      const account = await session()
      const result = await enableAutoSync(account.user.id, secret, context, reload)
      if (!result) throw new Error('Aguarda um momento e tenta novamente.')
      setSecret('')
      setPreview(null)
      setMessage('Protecção ligada. Não precisas de guardar cópias manualmente.')
    })
  }

  function changeMode(next: ScreenMode) {
    setMode(next)
    setError('')
    setMessage('')
    setPreview(null)
    setComparison(null)
    setConfirm('')
    setSecret('')
  }

  const isConflict = syncState?.kind === 'conflict'

  return (
    <div data-hide-add-button className="flex flex-col gap-3 text-sm">
      <div className="ever-settings-vault flex flex-col gap-3 rounded-xl border border-border bg-background/40 p-3">
        <div className="flex items-center gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            aria-hidden="true"
          >
            {autoOn ? <CloudCheck size={23} /> : <Cloud size={23} />}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">Guardar os meus dados</h3>
            <p className="text-muted">Cópia cifrada e sincronização, quando quiseres.</p>
          </div>
        </div>

        {autoOn ? (
          <div className="flex flex-col gap-2 rounded-xl bg-surface p-3" role="status">
            <p className="font-semibold text-primary">Protecção ligada</p>
            <p>
              Enquanto usas o EverMetical, as alterações são guardadas na tua conta quando há
              Internet.
            </p>
            <p className="text-muted">{syncState?.detail ?? 'A acompanhar as alterações.'}</p>
            <p className="text-muted">
              Quando voltares a abrir a aplicação, activa com o mesmo código.
            </p>
          </div>
        ) : (
          <>
            <p className="text-muted">
              {isConflict
                ? 'A sincronização está em pausa. Confirma primeiro as diferenças; nada será substituído.'
                : mode === 'bring-data'
                  ? 'Já usaste o EverMetical? Traz os dados da tua conta para este telemóvel.'
                  : 'Activa a protecção para guardar automaticamente as tuas alterações online.'}
            </p>
            <label htmlFor="codigo-dados" className="flex flex-col gap-1 font-semibold">
              {mode === 'bring-data' || isConflict
                ? 'O teu código de recuperação'
                : 'Cria um código de recuperação'}
              <input
                id="codigo-dados"
                type="password"
                autoComplete="off"
                minLength={12}
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                className="h-12 rounded-xl border border-border bg-surface px-3 text-sm"
                placeholder="Pelo menos 12 caracteres"
              />
            </label>
            <p className="text-muted">
              Guarda o código num sítio seguro. Será necessário ao mudar de telemóvel ou reactivar a
              protecção.
            </p>
            {mode === 'protect' ? (
              <Button disabled={busy || secret.length < 12} onClick={activate}>
                {busy ? 'A proteger os dados…' : 'Activar protecção automática'}
              </Button>
            ) : (
              <Button disabled={busy || secret.length < 12} onClick={download}>
                {busy ? 'A procurar os teus dados…' : 'Procurar os meus dados'}
              </Button>
            )}
            {restoreOnly ? null : (
              <button
                type="button"
                className="min-h-11 self-center px-2 text-primary font-semibold"
                onClick={() => changeMode(mode === 'protect' ? 'bring-data' : 'protect')}
              >
                {mode === 'protect'
                  ? 'Já tenho dados noutro telemóvel'
                  : 'Voltar à protecção automática'}
              </button>
            )}
          </>
        )}

        {isConflict && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-xl border border-danger p-3 text-danger"
          >
            <p>Existem alterações diferentes neste telemóvel e na nuvem. Nada foi substituído.</p>
            <p>
              Faz primeiro uma cópia local em ficheiro. Depois podes comparar os dois lados sem
              apagar nada.
            </p>
            <Button variant="text" disabled={busy || secret.length < 12} onClick={compareVersions}>
              Comparar sem substituir
            </Button>
          </div>
        )}
        {!autoOn && syncState && !isConflict && syncState.kind !== 'off' && (
          <p role="status" className="text-muted">
            {syncState.detail}
          </p>
        )}
        {busy && (
          <p role="status" className="text-muted">
            A verificar a tua conta…
          </p>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-primary">
            {message}
          </p>
        )}
      </div>

      {comparison && (
        <section
          aria-label="Comparação segura dos orçamentos"
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3"
        >
          <h4 className="font-bold">Diferenças entre os orçamentos</h4>
          <p className="text-muted">
            Nuvem: revisão {comparison.revision}. Estes números ajudam a comparar, mas não dizem
            qual a versão mais recente.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th scope="col" className="py-2">
                    Dados
                  </th>
                  <th scope="col">Telemóvel</th>
                  <th scope="col">Nuvem</th>
                  <th scope="col">Diferenças</th>
                </tr>
              </thead>
              <tbody>
                {comparison.differences.map((diff) => (
                  <tr key={diff.label} className="border-t border-border">
                    <th scope="row" className="py-2 font-medium">
                      {diff.label}
                    </th>
                    <td>{diff.local}</td>
                    <td>{diff.online}</td>
                    <td>{diff.onlyLocal + diff.onlyOnline + diff.changed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-warning">
            Não substituímos nem juntámos registos. Se houver movimentos diferentes, conserva as
            duas cópias antes de escolher como proceder.
          </p>
          <Button variant="text" onClick={() => setComparison(null)}>
            Fechar comparação
          </Button>
        </section>
      )}

      {preview && (
        <section
          className="flex flex-col gap-3 rounded-xl border border-border p-3"
          aria-label="Pré-visualização dos dados guardados"
        >
          <p className="font-semibold">Encontrámos os teus dados</p>
          <p>
            {preview.summary.accounts} contas · {preview.summary.categories} envelopes ·{' '}
            {preview.summary.transactions} movimentos · {preview.summary.debts} dívidas
          </p>
          <p className="text-danger">
            A recuperação substitui os dados DESTA conta neste telemóvel. Se já fizeste alterações
            aqui, guarda primeiro uma cópia em ficheiro.
          </p>
          <label className="flex flex-col gap-1 font-semibold">
            Para confirmar, escreve SUBSTITUIR
            <input
              type="text"
              autoComplete="off"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className="h-12 rounded-xl border border-border bg-background px-3"
            />
          </label>
          <Button disabled={busy || autoOn || confirm.trim() !== 'SUBSTITUIR'} onClick={restore}>
            Trazer estes dados para o telemóvel
          </Button>
          <Button
            variant="text"
            onClick={() => {
              setPreview(null)
              setConfirm('')
            }}
          >
            Cancelar
          </Button>
        </section>
      )}

      {restoreOnly ? null : (
        <details className="rounded-xl border border-border px-3 py-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-muted">
            Outras opções
          </summary>
          <div className="flex flex-col gap-2 pb-2">
            <p className="text-muted">Só precisas destas opções em situações especiais.</p>
            {autoOn ? (
              <Button variant="text" onClick={() => turnOffAutoSync(userId)} disabled={busy}>
                Pausar a protecção neste telemóvel
              </Button>
            ) : (
              <Button variant="text" disabled={busy || secret.length < 12} onClick={send}>
                Guardar uma cópia online agora
              </Button>
            )}
            <p className="text-muted">
              Se houver alterações diferentes em dois telemóveis, o EverMetical pára para proteger
              os teus dados. Não junta automaticamente versões em conflito.
            </p>
          </div>
        </details>
      )}
      <p className="flex items-start gap-2 text-muted">
        <ShieldCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" /> Os
        teus dados são cifrados antes de sair deste dispositivo.
      </p>
    </div>
  )
}
