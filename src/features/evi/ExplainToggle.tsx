import { Info } from 'lucide-react'
import { useState } from 'react'
import { GLOSSARY } from '../../domain/evi/glossary'
import type { ConceptId } from '../../domain/evi/types'

/**
 * ⓘ "O que é …?" (DE4): a Evi explica um conceito de cada vez, em 1–2 frases, ali mesmo.
 * `onDark` para usar sobre o cartão petróleo.
 */
export function ExplainToggle({
  concept,
  onDark = false,
  label,
}: {
  concept: ConceptId
  onDark?: boolean
  /** Texto visível ao lado do ⓘ (ex.: "O que é o Xitique?"). Sem ele, só o ícone. */
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const { term, text } = GLOSSARY[concept]
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-label={label ? undefined : `O que é ${term}?`}
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-1.5 rounded-full focus-visible:outline-2 ${
          label ? 'min-h-11 self-start text-sm font-semibold' : 'size-8 justify-center'
        } ${
          onDark
            ? 'text-on-petrol/80 focus-visible:outline-highlight'
            : label
              ? 'text-primary focus-visible:outline-primary'
              : 'text-muted focus-visible:outline-primary'
        }`}
      >
        <Info aria-hidden="true" size={18} />
        {label}
      </button>
      {open ? (
        <span
          role="note"
          className={`mt-1 block rounded-xl p-3 text-sm font-normal ${
            onDark ? 'bg-on-petrol/10 text-on-petrol' : 'bg-primary/10 text-text'
          }`}
        >
          <span className="font-semibold">Evi · {term}: </span>
          {text}
        </span>
      ) : null}
    </span>
  )
}
