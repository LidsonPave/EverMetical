import { ChevronDown, Info, MessageSquareText, Star, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { APP_VERSION } from '../../app/version'
import { Button } from '../../components/ui/Button'
import { buildFeedbackMailto, SUPPORT_EMAIL } from './feedback'

const MESSAGE_MAX_LENGTH = 1500

/** Linha que abre e fecha um painel por baixo. */
export function ExpandRow({
  icon: Icon,
  label,
  description,
  children,
}: {
  icon: LucideIcon
  label: string
  description: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <li className="flex flex-col gap-3 py-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Icon aria-hidden="true" size={20} className="text-primary" />
        </span>
        <span className="flex grow flex-col">
          <span className="font-semibold">{label}</span>
          <span className="text-sm text-muted">{description}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          size={20}
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? children : null}
    </li>
  )
}

/** Enviar opinião (D54): abre o e-mail da pessoa já preenchido para o suporte. */
export function FeedbackForm() {
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const ready = message.trim().length > 0
  const href = buildFeedbackMailto({ message, rating, version: APP_VERSION })

  return (
    <div data-hide-add-button className="flex flex-col gap-3 rounded-xl bg-background p-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Que nota dás à app?</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`${value} de 5`}
              aria-pressed={rating === value}
              onClick={() => setRating(rating === value ? null : value)}
              className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Star
                aria-hidden="true"
                size={28}
                className={rating !== null && value <= rating ? 'text-warning' : 'text-muted'}
                fill={rating !== null && value <= rating ? 'currentColor' : 'none'}
              />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="opiniao" className="text-sm font-semibold">
          O que achaste da app?
        </label>
        <textarea
          id="opiniao"
          rows={5}
          maxLength={MESSAGE_MAX_LENGTH}
          placeholder="O que gostaste, o que falta, o que não percebeste…"
          value={message}
          onChange={(event) => {
            setMessage(event.target.value)
            setSent(false)
          }}
          className="rounded-xl border border-border bg-surface p-3 focus:border-primary focus:outline-none"
        />
        <p className="text-sm text-muted">
          Vai por e-mail para {SUPPORT_EMAIL}, com a nota e a versão da app. Nunca enviamos os teus
          dados financeiros.
        </p>
      </div>
      {ready ? (
        <a
          href={href}
          onClick={() => setSent(true)}
          className="flex min-h-12 items-center justify-center rounded-2xl bg-primary px-4 font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Enviar por e-mail
        </a>
      ) : (
        <Button disabled>Enviar por e-mail</Button>
      )}
      {sent ? (
        <p role="status" className="text-sm">
          Abrimos o teu e-mail com tudo preenchido: só falta carregar em Enviar. Obrigado! Se não
          abriu, escreve para <strong>{SUPPORT_EMAIL}</strong>.
        </p>
      ) : null}
    </div>
  )
}

/** Sobre a app (D54). */
export function AboutApp() {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-background p-3 text-sm">
      <p>
        <strong>EverMetical</strong> · versão {APP_VERSION}
      </p>
      <p>Cada metical com um propósito.</p>
      <p>
        Os teus dados financeiros são guardados neste dispositivo. Se activares a protecção
        automática, uma cópia cifrada fica associada à tua conta online.
      </p>
      <p className="text-muted">Feito em Moçambique por Lidson Pave.</p>
    </div>
  )
}

/** Secção Ajuda das Configurações. */
export function HelpSettings() {
  return (
    <ul className="-my-3 divide-y divide-border">
      <ExpandRow
        icon={MessageSquareText}
        label="Enviar opinião"
        description="Diz-nos o que achas da app."
      >
        <FeedbackForm />
      </ExpandRow>
      <ExpandRow
        icon={Info}
        label="Sobre a app"
        description={`Versão ${APP_VERSION} e privacidade.`}
      >
        <AboutApp />
      </ExpandRow>
    </ul>
  )
}
