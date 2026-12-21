import { X } from 'lucide-react'
import { Link } from 'react-router'
import type { EviMessage } from '../../domain/evi/types'
import { EviEmoji, EviText } from './EviText'
import { ExplainToggle } from './ExplainToggle'

const TONE: Record<EviMessage['tone'], string> = {
  neutral: 'border-border bg-surface',
  positive: 'border-primary/30 bg-surface',
  attention: 'border-warning/50 bg-surface',
}

/** Avatar da Evi, inspirado na identidade visual aprovada; guardado localmente e disponível offline. */
export function EviBadge({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 text-sm font-semibold ${onDark ? 'text-on-petrol' : 'text-text'}`}
    >
      <img
        src="/evi-mascote.png"
        alt=""
        aria-hidden="true"
        width={44}
        height={44}
        className="size-11 shrink-0 rounded-2xl object-cover"
      />
      <span className="flex flex-col gap-0.5 leading-tight">
        <span>Evi</span>
        <span className={`text-caption font-normal ${onDark ? 'text-on-petrol/75' : 'text-muted'}`}>
          A tua assistente
        </span>
      </span>
    </span>
  )
}

interface EviCardProps {
  message: EviMessage
  onDismiss?: (message: EviMessage) => void
}

/**
 * Cartão da Evi para dicas, respostas e estados vazios (EVI §5). Nunca tapa conteúdo: fica no
 * fluxo da página. Uma por ecrã.
 */
export function EviCard({ message, onDismiss }: EviCardProps) {
  const hasDismissAction = message.actions.some((action) => action.intent.type === 'dismiss')
  const dismissible = message.kind === 'tip' && onDismiss !== undefined && !hasDismissAction
  return (
    <section
      aria-label="Evi"
      role={message.kind === 'feedback' ? 'status' : undefined}
      className={`flex flex-col gap-3 rounded-3xl border p-4 shadow-sm ${TONE[message.tone]}`}
    >
      <div className="flex items-center gap-2">
        <EviBadge />
        <span className="grow" />
        {message.concept ? <ExplainToggle concept={message.concept} /> : null}
        {dismissible ? (
          <button
            type="button"
            aria-label="Fechar dica"
            onClick={() => onDismiss(message)}
            className="inline-flex size-8 items-center justify-center rounded-full text-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X aria-hidden="true" size={18} />
          </button>
        ) : null}
      </div>
      {message.title ? (
        <h2 className="text-sm font-bold leading-snug">
          <EviText text={message.title} />
        </h2>
      ) : null}
      <p className="text-sm leading-relaxed text-text">
        <EviText text={message.text} />
        <EviEmoji emoji={message.emoji} />
      </p>
      {message.actions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {message.actions.map((action) =>
            action.intent.type === 'navigate' ? (
              <Link
                key={action.label}
                to={action.intent.to}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {action.label}
              </Link>
            ) : action.intent.type === 'dismiss' && onDismiss ? (
              <button
                key={action.label}
                type="button"
                onClick={() => onDismiss(message)}
                className="min-h-11 rounded-xl px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                {action.label}
              </button>
            ) : null,
          )}
        </div>
      ) : null}
    </section>
  )
}
