import {
  INCOME_ORIGIN_SUGGESTIONS,
  QUESTIONS,
  SUGGESTED_GROUPS,
  type Question,
  type QuestionId,
} from './catalog'

/** Respostas de "Ajuda-me a escolher" (ids das opções). Nunca contêm valores financeiros. */
export type OnboardingAnswers = Record<QuestionId, string[]>

export function emptyAnswers(): OnboardingAnswers {
  return { incomeSources: [], spending: [], savings: [] }
}

function findQuestion(id: QuestionId): Question {
  const question = QUESTIONS.find((candidate) => candidate.id === id)
  if (!question) {
    throw new RangeError(`Pergunta desconhecida: ${id}`)
  }
  return question
}

/**
 * Marca ou desmarca uma opção. Uma opção exclusiva ("Ainda não sei") desmarca as outras;
 * escolher outra opção desmarca a exclusiva.
 */
export function toggleOption(
  questionId: QuestionId,
  selected: readonly string[],
  optionId: string,
): string[] {
  const question = findQuestion(questionId)
  const option = question.options.find((candidate) => candidate.id === optionId)
  if (!option) {
    throw new RangeError(`Opção desconhecida: ${optionId}`)
  }
  if (selected.includes(optionId)) {
    return selected.filter((id) => id !== optionId)
  }
  if (option.exclusive) {
    return [optionId]
  }
  const exclusiveIds = question.options.filter((item) => item.exclusive).map((item) => item.id)
  return [...selected.filter((id) => !exclusiveIds.includes(id)), optionId]
}

/** Categorias sugeridas pelas respostas, pela ordem do catálogo e sem repetições. */
export function suggestCategories(answers: OnboardingAnswers): string[] {
  const suggested = new Set<string>()
  for (const question of QUESTIONS) {
    for (const option of question.options) {
      if (answers[question.id].includes(option.id)) {
        option.suggestsCategories?.forEach((name) => suggested.add(name))
      }
    }
  }
  return SUGGESTED_GROUPS.flatMap((group) => group.categories).filter((name) =>
    suggested.has(name),
  )
}

/** As 6 origens de receita sugeridas, com as que a pessoa indicou primeiro (D47 §4). */
export function suggestIncomeOrigins(answers: OnboardingAnswers): string[] {
  const question = findQuestion('incomeSources')
  const first = question.options
    .filter((option) => answers.incomeSources.includes(option.id) && option.suggestsOrigin)
    .map((option) => option.suggestsOrigin as string)
  return [...first, ...INCOME_ORIGIN_SUGGESTIONS.filter((origin) => !first.includes(origin))]
}
