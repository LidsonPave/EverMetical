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
      hint: 'Dá uma missão a cada metical até o Por distribuir chegar a 0.',
      action: { label: 'Distribuir', to: '/orcamentos' },
    },
    {
      label: 'Registar a primeira despesa',
      done: summary.hasExpense,
      hint: 'Quando gastares, regista aqui. Leva poucos segundos.',
      action: { label: 'Registar despesa', to: '/adicionar' },
    },
  ]
}
