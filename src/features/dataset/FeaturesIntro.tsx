import { useState } from 'react'
import { PiggyBank, Sparkles, Wallet, type LucideIcon } from 'lucide-react'
import { Button } from '../../components/ui/Button'

interface Slide {
  icon: LucideIcon
  title: string
  text: string
}

/** Três benefícios, sem sugerir que a Evi já conhece dados que ainda não existem. */
const SLIDES: Slide[] = [
  {
    icon: Wallet,
    title: 'Organiza o teu dinheiro',
    text: 'Regista receitas, despesas e transferências e acompanha os teus saldos.',
  },
  {
    icon: PiggyBank,
    title: 'Planeia melhor',
    text: 'Organiza orçamentos, poupanças e objectivos financeiros.',
  },
  {
    icon: Sparkles,
    title: 'Conhece a Evi',
    text: 'A Evi ajuda-te a compreender os teus registos, à medida que os fores fazendo.',
  },
]

/** Apresentação curta (Etapa 2): anterior/continuar, indicador de progresso e saltar. */
export function FeaturesIntro({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const slide = SLIDES[index]
  if (!slide) return null
  const Icon = slide.icon
  const last = index === SLIDES.length - 1

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between gap-6 px-5 py-8">
      <div className="flex justify-end">
        <button
          type="button"
          className="min-h-11 rounded-xl px-3 font-semibold text-primary"
          onClick={onDone}
        >
          Saltar
        </button>
      </div>
      <section className="flex flex-col items-center gap-4 text-center">
        <div className="flex size-20 items-center justify-center rounded-3xl bg-brand-petrol text-highlight">
          <Icon size={38} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold">{slide.title}</h1>
        <p className="text-muted">{slide.text}</p>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {index + 1} de {SLIDES.length}
        </p>
      </section>
      <div className="flex flex-col gap-3">
        <Button onClick={() => (last ? onDone() : setIndex(index + 1))}>
          {last ? 'Continuar' : 'Seguinte'}
        </Button>
        {index > 0 ? (
          <Button variant="text" onClick={() => setIndex(index - 1)}>
            Anterior
          </Button>
        ) : null}
      </div>
    </main>
  )
}
