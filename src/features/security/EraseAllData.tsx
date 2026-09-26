import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { eraseAllData } from '../../domain/services/securityService'

const CONFIRM_WORD = 'APAGAR'

interface EraseAllDataProps {
  context?: ServiceContext
  onCancel: () => void
  onErased: () => void
}

/** Apagar todos os dados (D54): só depois de escrever APAGAR. Não se desfaz. */
export function EraseAllData({ context = defaultContext, onCancel, onErased }: EraseAllDataProps) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = text.trim().toLocaleUpperCase('pt') === CONFIRM_WORD

  return (
    <div data-hide-add-button className="flex flex-col gap-3 text-text">
      <p className="text-sm">
        Apaga deste telemóvel as contas, os movimentos, os orçamentos, as dívidas, o Xitique, o
        perfil e o PIN. <strong>Não dá para desfazer.</strong> Se tiveres uma cópia de segurança,
        podes restaurá-la depois.
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="apagar-confirmar" className="text-sm font-semibold">
          Escreve {CONFIRM_WORD} para confirmar
        </label>
        <input
          id="apagar-confirmar"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-12 rounded-xl border border-border bg-surface px-3 focus:border-danger focus:outline-none"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          variant="danger"
          disabled={!ready || saving}
          onClick={() => {
            setSaving(true)
            setError(null)
            eraseAllData(context).then(
              () => {
                window.location.hash = '#/'
                onErased()
              },
              (caught: unknown) => {
                setError(caught instanceof Error ? caught.message : 'Não foi possível apagar.')
                setSaving(false)
              },
            )
          }}
        >
          Apagar tudo
        </Button>
      </div>
    </div>
  )
}
