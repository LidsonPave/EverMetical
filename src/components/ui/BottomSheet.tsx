import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

interface BottomSheetProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Fica fixo no fundo da janela, sempre à vista (ex.: o botão de confirmar). */
  footer?: ReactNode
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Janela inferior: sobrepõe-se à página (inclusive à navegação), sem mexer no que está por baixo.
 * Cabe sempre no ecrã (o corpo tem scroll próprio e o rodapé fica fixo), respeita a área segura,
 * fecha com o X, com Esc ou ao tocar fora, e devolve o foco a quem a abriu.
 */
export function BottomSheet({ title, onClose, children, footer }: BottomSheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  // Entrada suave (sem movimento se o utilizador pediu menos animação: ver motion-reduce).
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // A página por baixo não desliza enquanto a janela está aberta; o foco volta ao sítio de origem.
  useEffect(() => {
    const opener = document.activeElement
    if (opener instanceof HTMLElement) opener.blur()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      closeRef.current()
      return
    }
    if (event.key !== 'Tab' || !panelRef.current) return
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = items[0]
    const last = items.at(-1)
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-brand-petrol/55 transition-opacity duration-200 motion-reduce:transition-none ${
          shown ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`relative flex max-h-[85dvh] w-full max-w-xl flex-col rounded-t-3xl border-t border-border bg-surface shadow-2xl outline-none transition-transform duration-200 motion-reduce:transition-none ${
          shown ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <header className="flex items-center gap-2 px-4 pt-3 pb-1">
          <h2 id={titleId} className="grow text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X aria-hidden="true" size={22} />
          </button>
        </header>
        <div className="flex min-h-0 grow flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-3">
          {children}
        </div>
        <div
          className={`px-4 pb-[max(1rem,env(safe-area-inset-bottom))] ${
            footer ? 'border-t border-border pt-3' : ''
          }`}
        >
          {footer}
        </div>
      </section>
    </div>
  )
}
