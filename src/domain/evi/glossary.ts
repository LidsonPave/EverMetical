import type { ConceptId } from './types'

export interface Concept {
  /** Nome do conceito, como aparece na app. */
  term: string
  /** Explicação curta: uma ideia, 1–2 frases (EVI §7.2). */
  text: string
}

/** Glossário da Evi (DE4): um conceito de cada vez, sem textos longos. */
export const GLOSSARY: Readonly<Record<ConceptId, Concept>> = {
  readyToAssign: {
    term: 'Por distribuir',
    text: 'É o dinheiro que tens, mas que ainda não recebeu uma missão. Dá-lhe uma missão nos Orçamentos.',
  },
  accountsVsBudgets: {
    term: 'Contas e Orçamentos',
    text: 'Contas mostram onde o dinheiro está. Orçamentos mostram para que o dinheiro serve.',
  },
  available: {
    term: 'Disponível',
    text: 'É o que ainda podes gastar nesta categoria este mês.',
  },
  target: {
    term: 'Meta',
    text: 'É quanto queres juntar ou gastar numa categoria. A meta não move dinheiro: só tu o fazes, com Dar.',
  },
  cover: {
    term: 'Cobrir',
    text: 'Quando gastas mais do que tinhas, tiras dinheiro de outro sítio para a categoria voltar a zero.',
  },
  transfer: {
    term: 'Transferência',
    text: 'Mudar dinheiro entre contas tuas. Não é receita nem despesa: o orçamento fica igual.',
  },
  debts: {
    term: 'Dívidas',
    text: 'O que pedes emprestado não é receita, e o que emprestas não é gasto do dia-a-dia.',
  },
  xitique: {
    term: 'Xitique',
    text: 'Poupança em grupo: todos pagam a mesma quota e, em cada volta, uma pessoa recebe tudo.',
  },
}
