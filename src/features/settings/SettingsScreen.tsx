import { Camera } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useSettings } from '../../app/providers/SettingsContext'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import type { ThemePreference } from '../../domain/models/settings'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import {
  NAME_MAX_LENGTH,
  updateAvatar,
  updateDisplayName,
  updateTheme,
} from '../../domain/services/settingsService'
import { EviSettings } from '../evi/EviSettings'
import { pauseAutoLock } from '../security/autoLockPause'
import { EraseAllRow, SecuritySettings } from '../security/SecuritySettings'
import { resizeToAvatar } from './avatarImage'
import { BackupSettings } from './BackupSettings'
import { HelpSettings } from './HelpSettings'

const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted">{title}</h2>
      <div className="rounded-2xl border border-border bg-surface p-4">{children}</div>
    </section>
  )
}

/** Configurações (D54): perfil, aparência, segurança, os teus dados e ajuda. */
export function SettingsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { settings, reload } = useSettings()
  const [editingName, setEditingName] = useState(false)
  const [nameText, setNameText] = useState(settings.displayName ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (operation: () => Promise<unknown>, after?: () => void) => {
    setSaving(true)
    setError(null)
    try {
      await operation()
      after?.()
      reload()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <ScreenHeader title="Configurações" />

      <div className="flex flex-col gap-6">
        <Section title="Perfil">
          {editingName ? (
            <form
              noValidate
              data-hide-add-button
              onSubmit={(event) => {
                event.preventDefault()
                void run(
                  () => updateDisplayName(nameText, context),
                  () => setEditingName(false),
                )
              }}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="perfil-nome" className="text-sm font-semibold">
                  O teu nome
                </label>
                <input
                  id="perfil-nome"
                  type="text"
                  autoComplete="given-name"
                  autoFocus
                  maxLength={NAME_MAX_LENGTH}
                  placeholder="Ex.: Ana"
                  value={nameText}
                  onChange={(event) => setNameText(event.target.value)}
                  className="h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none"
                />
                <p className="text-sm text-muted">
                  Aparece no Início. Se o deixares vazio, não mostramos nome.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="text"
                  onClick={() => {
                    setNameText(settings.displayName ?? '')
                    setEditingName(false)
                  }}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  Guardar
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Avatar
                  name={settings.displayName}
                  photo={settings.avatar}
                  size="lg"
                  alt="A tua foto"
                />
                <span className="flex min-w-0 grow flex-col">
                  <span className="truncate text-lg font-semibold">
                    {settings.displayName ?? 'Sem nome'}
                  </span>
                  <span className="text-sm text-muted">
                    Os teus dados ficam só neste telemóvel.
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-primary px-3 text-sm font-semibold text-primary focus-within:outline-2 focus-within:outline-primary">
                  <Camera aria-hidden="true" size={18} />
                  {settings.avatar ? 'Mudar foto' : 'Escolher foto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={saving}
                    onClick={() => pauseAutoLock()}
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      event.target.value = ''
                      if (file) {
                        void run(async () => updateAvatar(await resizeToAvatar(file), context))
                      }
                    }}
                  />
                </label>
                {settings.avatar ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void run(() => updateAvatar(null, context))}
                    className="min-h-11 rounded-xl px-3 text-sm font-semibold text-danger focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    Remover foto
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setNameText(settings.displayName ?? '')
                    setEditingName(true)
                  }}
                  className="min-h-11 rounded-xl px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Editar nome
                </button>
              </div>
            </div>
          )}
        </Section>

        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}

        <Section title="Aparência">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">Tema</legend>
            <div className="flex flex-wrap gap-2">
              {THEME_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  selected={settings.theme === option.value}
                  onClick={() => {
                    if (!saving) void run(() => updateTheme(option.value, context))
                  }}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
            <p className="text-sm text-muted">O Automático segue o tema do telemóvel.</p>
          </fieldset>
        </Section>

        <Section title="Segurança">
          <SecuritySettings context={context} />
        </Section>

        <Section title="Os teus dados">
          <div className="flex flex-col gap-4">
            <BackupSettings context={context} />
            <div className="border-t border-border pt-4">
              <EraseAllRow context={context} />
            </div>
          </div>
        </Section>

        <Section title="Evi, a tua assistente">
          <EviSettings context={context} />
        </Section>

        <Section title="Ajuda">
          <HelpSettings />
        </Section>
      </div>
    </>
  )
}
