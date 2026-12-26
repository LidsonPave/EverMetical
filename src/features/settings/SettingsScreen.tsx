import {
  Camera,
  Cloud,
  HelpCircle,
  LockKeyhole,
  Palette,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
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
import { CloudAccountPanel } from '../auth/CloudAccountPanel'
import { DatasetSettings } from '../dataset/DatasetSettings'
import { EviSettings } from '../evi/EviSettings'
import { pauseAutoLock } from '../security/autoLockPause'
import { EraseAllRow, SecuritySettings } from '../security/SecuritySettings'
import { CloudVaultPanel } from '../sync/CloudVaultPanel'
import { resizeToAvatar } from './avatarImage'
import { BackupSettings } from './BackupSettings'
import { HelpSettings } from './HelpSettings'

const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

/** Cartão uniforme: um só nível visual e cabeçalho discreto, em vez de cartões dentro de cartões. */
function Section({
  title,
  icon: Icon,
  children,
  description,
}: {
  title: string
  icon: LucideIcon
  children: ReactNode
  description?: string
}) {
  return (
    <section aria-label={title} className="ever-settings-section flex flex-col gap-2">
      <div className="flex items-center gap-2 px-1">
        <Icon size={18} aria-hidden="true" className="text-primary" />
        <h2 className="text-sm font-bold text-muted">{title}</h2>
      </div>
      <div className="ever-settings-panel rounded-2xl border border-border bg-surface p-4">
        {description ? <p className="mb-3 text-sm text-muted">{description}</p> : null}
        {children}
      </div>
    </section>
  )
}

/** Configurações: uma leitura rápida, com operações avançadas recolhidas e sem alterações financeiras. */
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
    <div className="ever-settings-screen">
      <ScreenHeader title="Configurações" />
      <p className="-mt-2 mb-5 text-sm text-muted">
        Gere a tua conta, a privacidade e as preferências.
      </p>

      <div className="flex flex-col gap-5">
        <Section title="Perfil" icon={UserRound}>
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
              <label htmlFor="perfil-nome" className="flex flex-col gap-1.5 text-sm font-semibold">
                O teu nome
                <input
                  id="perfil-nome"
                  type="text"
                  autoComplete="given-name"
                  autoFocus
                  maxLength={NAME_MAX_LENGTH}
                  placeholder="Ex.: Ana"
                  value={nameText}
                  onChange={(event) => setNameText(event.target.value)}
                  className="h-12 w-full rounded-xl border border-border bg-background px-3 text-base text-text focus:border-primary focus:outline-2 focus:outline-primary"
                />
              </label>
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
              <div className="flex min-w-0 items-center gap-3">
                <Avatar
                  name={settings.displayName}
                  photo={settings.avatar}
                  size="lg"
                  alt="A tua foto"
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-lg font-bold">
                    {settings.displayName ?? 'Sem nome'}
                  </span>
                  <span className="text-sm text-muted">O teu perfil no EverMetical</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setNameText(settings.displayName ?? '')
                    setEditingName(true)
                  }}
                  className="min-h-11 rounded-xl border border-border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Editar nome
                </button>
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border px-2 text-sm font-semibold focus-within:outline-2 focus-within:outline-primary">
                  <Camera size={18} aria-hidden="true" />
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
                      if (file)
                        void run(async () => updateAvatar(await resizeToAvatar(file), context))
                    }}
                  />
                </label>
              </div>
              {settings.avatar ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void run(() => updateAvatar(null, context))}
                  className="min-h-11 self-start rounded-xl px-2 text-sm font-semibold text-danger focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Remover foto
                </button>
              ) : null}
            </div>
          )}
        </Section>

        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}

        <Section title="A minha conta" icon={ShieldCheck}>
          <CloudAccountPanel />
        </Section>

        <Section title="Segurança" icon={LockKeyhole}>
          <SecuritySettings context={context} />
        </Section>

        <Section title="Dados neste telemóvel" icon={Smartphone}>
          <DatasetSettings context={context} />
        </Section>

        <Section title="Os teus dados" icon={Cloud}>
          <CloudVaultPanel context={context} />
          <details className="ever-settings-details mt-3 rounded-xl border border-border">
            <summary className="flex min-h-12 cursor-pointer items-center px-3 py-2 text-sm font-semibold">
              Cópias em ficheiro e limpeza
            </summary>
            <div className="flex flex-col gap-4 border-t border-border p-3">
              <BackupSettings context={context} />
              <div className="border-t border-border pt-4">
                <EraseAllRow context={context} />
              </div>
            </div>
          </details>
        </Section>

        <Section title="Aparência" icon={Palette}>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold">Tema</legend>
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

        <Section title="Evi, a tua assistente" icon={Sparkles}>
          <div className="mb-3 flex items-center gap-3 border-b border-border pb-3">
            <img
              src="/evi-mascote.png"
              width={44}
              height={44}
              alt=""
              aria-hidden="true"
              className="size-11 rounded-xl object-cover"
            />
            <div className="flex flex-col">
              <span className="font-bold">Evi</span>
              <span className="text-sm text-muted">Dicas ao teu ritmo, sempre sob controlo.</span>
            </div>
          </div>
          <EviSettings context={context} />
        </Section>

        <Section title="Ajuda" icon={HelpCircle}>
          <HelpSettings />
        </Section>
      </div>
    </div>
  )
}
