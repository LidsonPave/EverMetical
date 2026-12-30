import { useState } from 'react'
import type { AccountType } from '../../domain/models/account'
import { parseMoneyInput } from '../../domain/money'
import { QUESTIONS, SUGGESTED_GROUPS } from '../../domain/onboarding/catalog'
import {
  emptyAnswers,
  suggestCategories,
  toggleOption,
  type OnboardingAnswers,
} from '../../domain/onboarding/suggestions'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { CategoriesStep } from './CategoriesStep'
import { DistributeStep } from './DistributeStep'
import { MoneyStep } from './MoneyStep'
import { NameStep } from './NameStep'
import { ONBOARDING_ACCOUNTS } from './onboardingAccounts'
import { QuestionStep } from './QuestionStep'
import { WelcomeStep } from './WelcomeStep'
import { QuickStartStep, type QuickStartInput } from './QuickStartStep'

type Step = 'welcome' | 'quick' | 'name' | 'money' | 'categories' | 'question' | 'distribute'

interface OnboardingFlowProps {
  onComplete: () => void
  /** Substituível nos testes. */
  context?: ServiceContext
  /** A apresentação inicial já foi vista: começa logo na configuração. */
  skipWelcome?: boolean
}

/**
 * Primeiro acesso (D47): nada é gravado até "Concluir"; aí tudo é gravado numa única
 * transacção (completeOnboarding).
 */
export function OnboardingFlow({
  onComplete,
  context = defaultContext,
  skipWelcome = false,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<Step>(skipWelcome ? 'quick' : 'welcome')
  const [name, setName] = useState('')
  const [amounts, setAmounts] = useState<Partial<Record<AccountType, string>>>({})
  const [selected, setSelected] = useState<string[]>([])
  const [answers, setAnswers] = useState<OnboardingAnswers>(emptyAnswers)
  const [usedHelp, setUsedHelp] = useState(false)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [assignments, setAssignments] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const accounts = ONBOARDING_ACCOUNTS.map((account) => ({
    name: account.name,
    type: account.type,
    openingBalance: parseMoneyInput(amounts[account.type] ?? '') ?? 0,
  }))
  const total = accounts.reduce((sum, account) => sum + account.openingBalance, 0)
  const chosen = SUGGESTED_GROUPS.flatMap((group) =>
    group.categories.filter((category) => selected.includes(category)),
  )

  /** `guided`: valores da distribuição guiada (por nome de categoria), em vez dos campos. */
  const finish = async (guided?: Record<string, number>) => {
    setSaving(true)
    setError(null)
    const withMoney = accounts.filter((account) => account.openingBalance > 0)
    try {
      await completeOnboarding(
        {
          displayName: name,
          accounts: withMoney.length > 0 ? withMoney : accounts.slice(0, 1),
          categories: SUGGESTED_GROUPS.flatMap((group) =>
            group.categories
              .filter((category) => selected.includes(category))
              .map((category) => ({ groupName: group.name, name: category })),
          ),
          assignments: chosen.map((category) => ({
            categoryName: category,
            amount: guided
              ? (guided[category] ?? 0)
              : (parseMoneyInput(assignments[category] ?? '') ?? 0),
          })),
          ...(usedHelp ? { answers } : {}),
        },
        context,
      )
      onComplete()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
      // Na distribuição guiada, o erro aparece no próprio resumo.
      if (guided) throw caught
    }
  }

  const finishQuick = async (input: QuickStartInput) => {
    setSaving(true)
    setError(null)
    try {
      await completeOnboarding(
        {
          displayName: input.name,
          accounts: [
            { name: input.accountName, type: input.accountType, openingBalance: input.amount },
          ],
          categories: [
            { groupName: 'Necessidades', name: 'Alimentação' },
            { groupName: 'Necessidades', name: 'Transporte' },
            { groupName: 'Necessidades', name: 'Habitação' },
            { groupName: 'Necessidades', name: 'Comunicação' },
            { groupName: 'Necessidades', name: 'Saúde' },
            { groupName: 'Economias', name: 'Poupança geral' },
            { groupName: 'Lazer', name: 'Compras pessoais' },
          ],
          assignments: [],
        },
        context,
      )
      onComplete()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível começar.')
      setSaving(false)
    }
  }

  const toggleCategory = (category: string) =>
    setSelected((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    )

  const showSuggestions = (finalAnswers: OnboardingAnswers) => {
    setSelected((current) => [...new Set([...current, ...suggestCategories(finalAnswers)])])
    setStep('categories')
  }

  switch (step) {
    case 'welcome':
      return <WelcomeStep onStart={() => setStep('quick')} onAdvanced={() => setStep('name')} />
    case 'quick':
      return (
        <QuickStartStep
          onBack={() => setStep('welcome')}
          {...(skipWelcome ? { onAdvanced: () => setStep('name') } : {})}
          onFinish={(input) => void finishQuick(input)}
          saving={saving}
          error={error}
        />
      )
    case 'name':
      return (
        <NameStep
          name={name}
          onChange={setName}
          onBack={() => setStep(skipWelcome ? 'quick' : 'welcome')}
          onNext={() => setStep('money')}
        />
      )
    case 'money':
      return (
        <MoneyStep
          amounts={amounts}
          onChange={(type, value) => setAmounts((current) => ({ ...current, [type]: value }))}
          onBack={() => setStep('name')}
          onNext={() => setStep('categories')}
        />
      )
    case 'categories':
      return (
        <CategoriesStep
          selected={selected}
          fromSuggestions={usedHelp}
          onToggle={toggleCategory}
          onHelp={() => {
            setUsedHelp(true)
            setQuestionIndex(0)
            setStep('question')
          }}
          onBack={() => setStep('money')}
          onNext={() => setStep('distribute')}
          onFinishWithout={() => void finish()}
          saving={saving}
          error={error}
        />
      )
    case 'question': {
      const question = QUESTIONS[questionIndex]
      if (!question) return null
      const next = (finalAnswers: OnboardingAnswers) => {
        if (questionIndex < QUESTIONS.length - 1) setQuestionIndex(questionIndex + 1)
        else showSuggestions(finalAnswers)
      }
      return (
        <QuestionStep
          key={question.id}
          question={question}
          index={questionIndex}
          total={QUESTIONS.length}
          selected={answers[question.id]}
          onToggle={(optionId) =>
            setAnswers((current) => ({
              ...current,
              [question.id]: toggleOption(question.id, current[question.id], optionId),
            }))
          }
          onBack={() => {
            if (questionIndex > 0) setQuestionIndex(questionIndex - 1)
            else {
              setUsedHelp(false)
              setStep('categories')
            }
          }}
          onNext={() => next(answers)}
          onSkip={() => {
            const skipped = { ...answers, [question.id]: [] }
            setAnswers(skipped)
            next(skipped)
          }}
        />
      )
    }
    case 'distribute':
      return (
        <DistributeStep
          total={total}
          categories={chosen}
          amounts={assignments}
          saving={saving}
          error={error}
          onChange={(category, value) =>
            setAssignments((current) => ({ ...current, [category]: value }))
          }
          onBack={() => setStep('categories')}
          onFinish={() => void finish()}
          onFinishGuided={(plan) =>
            finish(Object.fromEntries(plan.map((entry) => [entry.key, entry.amount])))
          }
        />
      )
  }
}
