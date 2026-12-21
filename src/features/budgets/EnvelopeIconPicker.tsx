import { useState } from 'react'
import { ENVELOPE_ICONS, getEnvelopeIcon } from './envelopeIcons'

/** Opcional: o utilizador pode deixar a aplicação sugerir um ícone e alterá-lo depois. */
export function EnvelopeIconPicker({
  name,
  value,
  onChange,
  goal = false,
}: {
  name: string
  value: string
  onChange: (key: string) => void
  goal?: boolean
}) {
  const [search, setSearch] = useState('')
  const Icon = getEnvelopeIcon(value, name, goal)
  const matching = ENVELOPE_ICONS.filter((item) =>
    item.label.toLocaleLowerCase('pt').includes(search.toLocaleLowerCase('pt')),
  )
  return (
    <details className="rounded-xl border border-border px-3 py-2">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="grow">
          Ícone <span className="font-normal text-muted">(opcional)</span>
        </span>
        <span className="text-caption text-primary">Escolher</span>
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-caption text-muted">
          Procurar ícone
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ex.: Telefone"
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-text"
          />
        </label>
        <div
          role="group"
          aria-label="Escolher ícone"
          className="grid grid-cols-5 gap-1.5 sm:grid-cols-7"
        >
          {matching.map(({ key, label, Icon: OptionIcon }) => {
            const selected = value === key
            return (
              <button
                key={key}
                type="button"
                title={label}
                aria-label={`Ícone ${label}`}
                aria-pressed={selected}
                onClick={() => onChange(key)}
                className={`flex min-h-11 items-center justify-center rounded-xl border ${selected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface text-muted'} focus-visible:outline-2 focus-visible:outline-primary`}
              >
                <OptionIcon size={21} aria-hidden="true" />
              </button>
            )
          })}
        </div>
        {matching.length === 0 ? (
          <p className="text-caption text-muted">
            Não encontrámos esse ícone. Podes escolher Outro ou deixar o símbolo sugerido.
          </p>
        ) : null}
      </div>
    </details>
  )
}
