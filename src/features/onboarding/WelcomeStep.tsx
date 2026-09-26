import { Banknote, ShieldCheck, Target } from 'lucide-react'
import { Button } from '../../components/ui/Button'

const points = [
  {
    icon: Banknote,
    text: 'Diz quanto dinheiro tens agora — na carteira, no M-Pesa, no e-Mola ou no banco.',
  },
  { icon: Target, text: 'Dá uma missão a cada metical: comida, transporte, poupança…' },
  { icon: ShieldCheck, text: 'Funciona sem Internet. Os teus dados ficam só no teu telemóvel.' },
]

export function WelcomeStep({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-dvh bg-brand-petrol text-on-petrol">
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-7 pt-16 pb-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <img src="/icons/icon-192.png" alt="" className="size-28" />
          <h1 className="text-3xl font-bold tracking-tight">EverMetical</h1>
          <p className="text-lg font-medium text-highlight">Cada metical com um propósito.</p>
        </div>

        <ul className="mt-12 flex flex-col gap-5">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3.5">
              <Icon aria-hidden="true" size={24} className="mt-0.5 shrink-0 text-highlight" />
              <span className="leading-relaxed">{text}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-col gap-3 pt-10">
          <Button variant="highlight" onClick={onStart}>
            Começar
          </Button>
          <p className="text-center text-sm text-on-petrol/80">Leva poucos minutos.</p>
        </div>
      </div>
    </div>
  )
}
