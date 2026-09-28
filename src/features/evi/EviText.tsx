import { formatMoney } from '../../domain/money'
import type { EviText as EviTextValue } from '../../domain/evi/types'

/** Texto da Evi: os valores vêm sempre do estado real e são formatados como no resto da app. */
export function EviText({ text, moneyClassName }: { text: EviTextValue; moneyClassName?: string }) {
  return (
    <>
      {text.map((part, index) =>
        typeof part === 'string' ? (
          part
        ) : (
          <span key={index} className={moneyClassName ?? 'font-semibold'}>
            {formatMoney(part.money)}
          </span>
        ),
      )}
    </>
  )
}

/** Emoji decorativo: os leitores de ecrã não o lêem (EVI §4.1, D43). */
export function EviEmoji({ emoji }: { emoji?: string }) {
  return emoji ? <span aria-hidden="true"> {emoji}</span> : null
}
