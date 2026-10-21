import type { ReactNode } from 'react'

interface ScreenHeaderProps {
  title: string
  description?: string
  /** Elemento à direita do título (ex.: a foto do perfil no Início). */
  aside?: ReactNode
  /** Ajuda por baixo do título (ex.: "O que é o Xitique?" da Evi). */
  help?: ReactNode
}

export function ScreenHeader({ title, description, aside, help }: ScreenHeaderProps) {
  return (
    <header className="mb-4 flex items-start gap-3">
      <div className="min-w-0 grow">
        <h1 className="text-xl font-bold text-text">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
        {help ? <div className="mt-1">{help}</div> : null}
      </div>
      {aside}
    </header>
  )
}
