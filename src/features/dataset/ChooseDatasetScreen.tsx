import { isAccountDataset, type DatasetInfo } from './datasetResolver'

function label(info: DatasetInfo): string {
  if (!isAccountDataset(info.name)) return 'Dados só neste telemóvel (sem conta)'
  return `Dados de uma conta (final ${info.name.slice(-6)})`
}

/** Só nomes e se tem PIN: nunca valores financeiros antes de desbloquear. */
export function ChooseDatasetScreen({
  candidates,
  onChoose,
}: {
  candidates: DatasetInfo[]
  onChoose: (name: string) => void
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
      <h1 className="text-2xl font-bold">Encontrámos vários conjuntos de dados</h1>
      <p className="text-muted">
        Escolhe quais queres abrir. Nada foi apagado nem alterado: os outros continuam neste
        telemóvel e podes abri-los mais tarde nas Configurações.
      </p>
      <ul className="flex flex-col gap-3">
        {candidates.map((info) => (
          <li key={info.name} className="rounded-2xl border border-border bg-surface p-4">
            <p className="font-semibold">{label(info)}</p>
            <p className="mb-3 text-sm text-muted">
              {info.hasPin ? 'Protegido por PIN.' : 'Sem PIN.'}
            </p>
            <button
              type="button"
              className="min-h-12 w-full rounded-xl bg-primary px-4 font-semibold text-on-accent"
              onClick={() => onChoose(info.name)}
            >
              Abrir estes dados
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
