import { TriangleAlert } from 'lucide-react'

interface ErrorStateProps {
  title: string
  message: string
  onRetry?: () => void
}

/** Estado de erro: o que aconteceu, o que fazer e, quando aplicável, tentar novamente (UX_FLOWS). */
export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="mx-auto max-w-xl px-4 pt-16 text-center">
      <TriangleAlert aria-hidden="true" size={40} className="mx-auto text-danger" />
      <h1 className="mt-4 text-xl font-bold text-text">{title}</h1>
      <p className="mt-2 text-muted">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 min-h-12 rounded-xl bg-primary px-6 font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Tentar novamente
        </button>
      ) : null}
    </div>
  )
}
