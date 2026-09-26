/**
 * Catálogo do primeiro acesso (D47): grupos e categorias sugeridos (DN7 + Apoio à família),
 * origens de receita sugeridas e as três perguntas de "Ajuda-me a escolher".
 * Tudo aqui são sugestões: nada é criado sem o utilizador confirmar.
 */

export interface SuggestedGroup {
  name: string
  /** Nome do ícone Lucide usado pela interface. */
  icon: string
  categories: readonly string[]
}

export const SUGGESTED_GROUPS: readonly SuggestedGroup[] = [
  {
    name: 'Necessidades',
    icon: 'house',
    categories: [
      'Alimentação',
      'Transporte',
      'Habitação',
      'Energia/Água',
      'Comunicação',
      'Saúde',
      'Educação',
      'Apoio à família',
    ],
  },
  {
    name: 'Emergência',
    icon: 'siren',
    categories: ['Fundo de emergência', 'Saúde inesperada', 'Reparações', 'Emergências familiares'],
  },
  {
    name: 'Economias',
    icon: 'piggy-bank',
    categories: ['Objetivos', 'Grandes compras', 'Estudos', 'Negócio', 'Poupança geral'],
  },
  {
    name: 'Lazer',
    icon: 'gamepad-2',
    categories: ['Entretenimento', 'Comer fora', 'Passeios', 'Compras pessoais'],
  },
]

/** Origens de receita sugeridas (D47 §4). Só são criadas quando o utilizador as escolhe. */
export const INCOME_ORIGIN_SUGGESTIONS: readonly string[] = [
  'Salário',
  'Negócio',
  'Biscates',
  'Ajuda de familiares',
  'Bolsa/mesada',
  'Pensão',
]

export type QuestionId = 'incomeSources' | 'spending' | 'savings'

export interface QuestionOption {
  id: string
  label: string
  /** Escolher esta opção desmarca as outras (e vice-versa). */
  exclusive?: boolean
  /** Categorias sugeridas por esta resposta (nomes do catálogo). */
  suggestsCategories?: readonly string[]
  /** Origem de receita que esta resposta coloca primeiro nas sugestões. */
  suggestsOrigin?: string
}

export interface Question {
  id: QuestionId
  title: string
  hint: string
  options: readonly QuestionOption[]
}

export const QUESTIONS: readonly Question[] = [
  {
    id: 'incomeSources',
    title: 'De onde costuma vir o teu dinheiro?',
    hint: 'Podes escolher mais do que uma.',
    options: [
      { id: 'salary', label: 'Salário', suggestsOrigin: 'Salário' },
      { id: 'business', label: 'Negócio ou venda', suggestsOrigin: 'Negócio' },
      {
        id: 'side_jobs',
        label: 'Biscates ou trabalho por conta própria',
        suggestsOrigin: 'Biscates',
      },
      {
        id: 'family_help',
        label: 'Ajuda da família ou de outra pessoa',
        suggestsOrigin: 'Ajuda de familiares',
      },
      { id: 'allowance', label: 'Bolsa ou mesada', suggestsOrigin: 'Bolsa/mesada' },
      { id: 'pension', label: 'Pensão ou reforma', suggestsOrigin: 'Pensão' },
      {
        id: 'no_regular_income',
        label: 'De momento, não tenho entradas regulares',
        exclusive: true,
      },
    ],
  },
  {
    id: 'spending',
    title: 'Com o que costumas gastar dinheiro?',
    hint: 'Escolhe o que faz parte do teu dia a dia.',
    options: [
      { id: 'food', label: 'Comida e mercado', suggestsCategories: ['Alimentação'] },
      {
        id: 'transport',
        label: 'Chapa, táxi ou combustível',
        suggestsCategories: ['Transporte'],
      },
      {
        id: 'housing',
        label: 'Renda ou prestação da casa',
        suggestsCategories: ['Habitação'],
      },
      {
        id: 'utilities',
        label: 'Luz e água (Credelec, água)',
        suggestsCategories: ['Energia/Água'],
      },
      { id: 'communication', label: 'Crédito e internet', suggestsCategories: ['Comunicação'] },
      { id: 'health', label: 'Saúde e farmácia', suggestsCategories: ['Saúde'] },
      {
        id: 'education',
        label: 'Escola, propinas e material',
        suggestsCategories: ['Educação'],
      },
      { id: 'family_support', label: 'Apoio à família', suggestsCategories: ['Apoio à família'] },
      {
        id: 'going_out',
        label: 'Sair, passear, comer fora',
        suggestsCategories: ['Comer fora', 'Passeios'],
      },
      {
        id: 'personal_care',
        label: 'Roupa, cabelo e cuidados pessoais',
        suggestsCategories: ['Compras pessoais'],
      },
    ],
  },
  {
    id: 'savings',
    title: 'Para que gostarias de juntar dinheiro?',
    hint: 'Podes escolher mais do que uma.',
    options: [
      {
        id: 'emergency',
        label: 'Para uma emergência',
        suggestsCategories: ['Fundo de emergência'],
      },
      {
        id: 'big_purchase',
        label: 'Para uma compra grande',
        suggestsCategories: ['Grandes compras'],
      },
      { id: 'studies', label: 'Para estudos', suggestsCategories: ['Estudos'] },
      { id: 'business', label: 'Para um negócio', suggestsCategories: ['Negócio'] },
      {
        id: 'general',
        label: 'Só quero poupar, sem objectivo definido',
        suggestsCategories: ['Poupança geral'],
      },
      { id: 'unsure', label: 'Ainda não sei', exclusive: true },
    ],
  },
]
