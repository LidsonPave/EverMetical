interface ScreenHeaderProps {
  title: string
  description?: string
}

export function ScreenHeader({ title, description }: ScreenHeaderProps) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold text-text">{title}</h1>
      {description ? <p className="mt-1 text-muted">{description}</p> : null}
    </header>
  )
}
