interface ComingSoonProps {
  phase: string
}

/** Marcador temporário da Fase 1. Cada ecrã substitui-o pela funcionalidade real na fase indicada. */
export function ComingSoon({ phase }: ComingSoonProps) {
  return (
    <p className="rounded-xl border border-border bg-surface p-4 text-muted">
      Esta área chega na {phase}.
    </p>
  )
}
