import { Link } from 'react-router'
import type { EviMessage } from '../../domain/evi/types'
import { EviBadge } from './EviCard'
import { EviEmoji, EviText } from './EviText'
import { ExplainToggle } from './ExplainToggle'

const ACTION_CLASS =
  'flex min-h-12 items-center justify-center rounded-2xl bg-highlight px-4 font-semibold text-brand-petrol focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'

/**
 * A situação no Início (D49 + DE2), com a voz da Evi. Mantém a clareza do cartão do Por
 * distribuir e dos Primeiros passos: o que está a acontecer (título), o próximo passo, porque
 * importa, o que acontece ao tocar (dica debaixo do botão) e o progresso, quando ajuda.
 */
export function EviSituationCard({ message }: { message: EviMessage }) {
  const { progress } = message
  return (
    <section
      aria-label="Por distribuir"
      className="flex flex-col gap-2 rounded-2xl bg-brand-petrol p-4.5 text-on-petrol"
    >
      <div className="flex items-center gap-2">
        <EviBadge onDark />
        <span className="grow" />
        {message.concept ? <ExplainToggle concept={message.concept} onDark /> : null}
      </div>
      {message.title ? (
        <h2 className="text-xl leading-snug font-bold">
          <EviText text={message.title} moneyClassName="text-highlight" />
          <EviEmoji emoji={message.emoji} />
        </h2>
      ) : null}
      <p className="font-medium">
        <EviText text={message.text} />
      </p>
      {message.why ? (
        <p className="text-sm text-on-petrol/80">
          <EviText text={message.why} />
        </p>
      ) : null}
      {message.actions.map((action) =>
        action.intent.type === 'navigate' ? (
          <div key={action.label} className="mt-1 flex flex-col gap-1">
            <Link to={action.intent.to} className={ACTION_CLASS}>
              {action.label}
            </Link>
            {action.hint ? (
              <span className="text-center text-sm text-on-petrol/80">{action.hint}</span>
            ) : null}
          </div>
        ) : null,
      )}
      {progress ? (
        <div className="mt-1 flex flex-col gap-1.5 border-t border-on-petrol/20 pt-3">
          <span className="text-sm font-medium">
            {progress.label}: {progress.done} de {progress.total}
          </span>
          <span aria-hidden="true" className="flex gap-1.5">
            {Array.from({ length: progress.total }, (_, index) => (
              <span
                key={index}
                className={`h-1.5 grow rounded-full ${
                  index < progress.done ? 'bg-highlight' : 'bg-on-petrol/20'
                }`}
              />
            ))}
          </span>
        </div>
      ) : null}
    </section>
  )
}
