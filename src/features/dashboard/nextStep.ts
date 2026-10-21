import type { HomeData } from './homeData'

/**
 * Orientação sem guardar flags adicionais no IndexedDB: mostra apenas a próxima
 * acção a quem ainda não registou uma despesa. Nunca inventa valores.
 */
export type NextStep = {
  title: string
  detail: string
  action: string
  to: string
}

export function nextStepForHome(home: HomeData): NextStep | null {
  // Quem já começou a registar despesas não precisa de explicações a cada acesso.
  if (home.hasExpense) return null

  if (home.activeAccountCount === 0) {
    return {
      title: 'Adiciona uma conta',
      detail: 'Começa pela carteira, M-Pesa, e-Mola ou banco.',
      action: 'Ver contas',
      to: '/contas',
    }
  }

  if (home.activeEnvelopeCount === 0) {
    return {
      title: 'Cria o teu primeiro envelope',
      detail: 'Por exemplo, Alimentação ou Transporte.',
      action: 'Criar envelope',
      to: '/orcamentos',
    }
  }

  if (home.readyToAssign > 0) {
    return {
      title: 'Reserva dinheiro num envelope',
      detail: 'Escolhe um envelope e indica quanto vais reservar.',
      action: 'Distribuir dinheiro',
      to: '/distribuir',
    }
  }

  if (home.total <= 0) {
    return {
      title: 'Começa pelo dinheiro que tens',
      detail: 'Regista uma receita ou actualiza o saldo da tua conta.',
      action: 'Ver contas',
      to: '/contas',
    }
  }

  return {
    title: 'Já podes registar uma despesa',
    detail: 'Escolhe um envelope para saberes quanto te resta.',
    action: 'Registar despesa',
    to: '/adicionar',
  }
}
