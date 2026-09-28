import { Sparkles, X } from 'lucide-react'
import { Link } from 'react-router'
import type { EviMessage } from '../../domain/evi/types'
import { EviEmoji, EviText } from './EviText'
import { ExplainToggle } from './ExplainToggle'

const TONE: Record<EviMessage['tone'], string> = {
  neutral: 'border-primary/40 bg-primary/10',
  positive: 'border-primary/40 bg-primary/10',
  attention: 'border-warning/50 bg-warning/10',
}

/** Marca da Evi nos cartões: quem está a falar (o avatar final vem no polimento). */
export function EviBadge({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-sm font-semibold ${
        onDark ? 'text-highlight' : 'text-primary'
      }`}
    >
      <Sparkles aria-hidden="true" size={16} />
      Evi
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
      className={`flex flex-col gap-2 rounded-2xl border p-3.5 ${TONE[message.tone]}`}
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
        <h2 className="font-bold">
          <EviText text={message.title} />
        </h2>
      ) : null}
      <p>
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
                className="flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {action.label}
              </Link>
            ) : action.intent.type === 'dismiss' && onDismiss ? (
              <button
                key={action.label}
                type="button"
                onClick={() => onDismiss(message)}
                className="min-h-11 rounded-xl px-3 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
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
