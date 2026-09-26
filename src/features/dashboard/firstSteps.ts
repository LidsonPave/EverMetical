import type { HomeSummary } from './useHomeSummary'

export interface FirstStep {
  label: string
  done: boolean
  /** Texto de apoio quando é o próximo passo. */
  hint?: string
  /** Botão que leva a pessoa a fazer o passo, quando esse ecrã já existe. */
  action?: { label: string; to: string }
}

/** "Primeiros passos" do Início (RF23): o próximo passo fica sempre visível até tudo estar feito. */
export function firstSteps(summary: HomeSummary): FirstStep[] {
  return [
    { label: 'Dizer quanto dinheiro tens', done: true },
    { label: 'Escolher as categorias', done: true },
    {
      label: 'Distribuir tudo',
      done: summary.readyToAssign <= 0,
      // A acção "Distribuir dinheiro" já está em destaque no cartão acima (D49).
      hint: 'Usa "Distribuir dinheiro" acima até o Por distribuir chegar a 0.',
    },
    {
      label: 'Registar a primeira despesa',
      done: summary.hasExpense,
      hint: 'Quando gastares, regista aqui. Leva poucos segundos.',
      action: { label: 'Registar despesa', to: '/adicionar' },
    },
  ]
}
