import { Button } from '../../components/ui/Button'
import { StepLayout } from './StepLayout'

interface NameStepProps {
  name: string
  onChange: (name: string) => void
  onBack: () => void
  onNext: () => void
}

export function NameStep({ name, onChange, onBack, onNext }: NameStepProps) {
  return (
    <StepLayout
      label="Passo 1 de 4"
      progress={0.25}
      title="Como te chamas?"
      description="Só para te cumprimentarmos. Podes saltar este passo."
      onBack={onBack}
      footer={
        <>
          <Button onClick={onNext}>Continuar</Button>
          <Button
            variant="text"
            onClick={() => {
              onChange('')
              onNext()
            }}
          >
            Saltar
          </Button>
        </>
      }
    >
      <label htmlFor="nome" className="text-sm font-semibold">
        O teu nome
      </label>
      <input
        id="nome"
        type="text"
        autoComplete="given-name"
        placeholder="Ex.: Ana"
        value={name}
        onChange={(event) => onChange(event.target.value)}
        className="h-14 rounded-2xl border-2 border-border bg-surface px-4 text-lg focus:border-primary focus:outline-none"
      />
    </StepLayout>
  )
}
