import type { ReactNode } from 'react'

interface ScreenHeaderProps {
  title: string
  description?: string
  /** Elemento à direita do título (ex.: a foto do perfil no Início). */
  aside?: ReactNode
}

export function ScreenHeader({ title, description, aside }: ScreenHeaderProps) {
  return (
    <header className="mb-6 flex items-start gap-3">
      <div className="min-w-0 grow">
        <h1 className="text-2xl font-bold text-text">{title}</h1>
        {description ? <p className="mt-1 text-muted">{description}</p> : null}
      </div>
      {aside}
    </header>
  )
}
