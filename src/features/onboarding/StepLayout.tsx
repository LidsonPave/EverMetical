import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

interface StepLayoutProps {
  /** Ex.: "Passo 2 de 4" ou "Ajuda-me a escolher". */
  label: string
  /** Progresso de 0 a 1; sem valor, não mostra a barra. */
  progress?: number
  /** Texto à direita do rótulo (ex.: "1 de 3"). */
  counter?: string
  title: string
  description?: string
  onBack?: () => void
  children: ReactNode
  footer: ReactNode
}

/** Estrutura comum dos ecrãs do primeiro acesso: cabeçalho, conteúdo e acções em baixo. */
export function StepLayout({
  label,
  progress,
  counter,
  title,
  description,
  onBack,
  children,
  footer,
}: StepLayoutProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-6 pt-6 pb-8">
      <div className="flex items-center gap-3">
        {onBack ? (
          <button
            type="button"
            aria-label="Voltar"
            onClick={onBack}
            className="flex size-11 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronLeft aria-hidden="true" size={24} />
          </button>
        ) : null}
        <div className="flex grow flex-col gap-1.5">
          <div className="flex justify-between text-sm font-medium text-muted">
            <span>{label}</span>
            {counter ? <span className="font-semibold">{counter}</span> : null}
          </div>
          {progress === undefined ? null : (
            <div className="h-1.5 rounded-full bg-border" aria-hidden="true">
              <div
                className="h-1.5 rounded-full bg-primary"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-2.5">
        <h1 className="text-3xl leading-tight font-bold tracking-tight">{title}</h1>
        {description ? <p className="leading-relaxed text-muted">{description}</p> : null}
      </div>

      <div className="mt-6 flex flex-col gap-3">{children}</div>

      <div className="mt-auto flex flex-col gap-2 pt-6">{footer}</div>
    </div>
  )
}
