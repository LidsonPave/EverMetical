import { ArrowRight, ChartNoAxesCombined, ShieldCheck, Wallet, Sparkles, Check } from 'lucide-react'
import { Button } from '../../components/ui/Button'

const benefits = [
  { icon: Wallet, title: 'Tudo num só lugar', description: 'Acompanha os teus saldos sem complicações.' },
  { icon: ChartNoAxesCombined, title: 'Mais clareza no dia a dia', description: 'Regista movimentos e percebe para onde vai o dinheiro.' },
  { icon: ShieldCheck, title: 'Os teus dados, sob controlo', description: 'Continua a usar a aplicação mesmo sem Internet.' },
]

export function WelcomeStep({ onStart, onAdvanced }: { onStart: () => void; onAdvanced?: () => void }) {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 pb-8 pt-7 sm:px-8 sm:pt-10">
        <header className="flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" className="size-12 shrink-0 rounded-2xl shadow-sm" />
          <div className="min-w-0">
            <p className="text-lg font-bold tracking-tight">EverMetical</p>
            <p className="text-xs text-muted sm:text-sm">Cada metical com um propósito.</p>
          </div>
        </header>

        <section className="pt-11 sm:pt-16" aria-labelledby="welcome-heading">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
            <Sparkles size={14} aria-hidden="true" /> Bem-vindo ao teu espaço financeiro
          </span>
          <h1 id="welcome-heading" className="mt-5 max-w-lg text-[clamp(2.15rem,8vw,3.25rem)] font-extrabold leading-[1.1] tracking-tight">
            O teu dinheiro.<br /><span className="text-primary">Mais controlo.</span><br />Mais tranquilidade.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">
            Organiza o que tens, acompanha o que gastas e constrói os teus planos, um metical de cada vez.
          </p>
        </section>

        <section aria-label="O que podes fazer" className="mt-9 overflow-hidden rounded-3xl border border-border bg-surface sm:mt-11">
          {benefits.map(({ icon: Icon, title, description }, index) => (
            <div key={title} className={`flex items-start gap-4 p-4 sm:p-5 ${index ? 'border-t border-border' : ''}`}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Icon size={21} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold sm:text-base">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
              </div>
            </div>
          ))}
        </section>

        <footer className="mt-auto pt-9">
          <Button onClick={onStart} className="flex min-h-14 items-center justify-center gap-3 rounded-2xl text-base shadow-sm">
            Começar agora <ArrowRight size={19} aria-hidden="true" />
          </Button>
          {onAdvanced ? (
            <button onClick={onAdvanced} type="button" className="mt-3 min-h-12 w-full rounded-xl text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary">
              Prefiro configurar ao meu ritmo
            </button>
          ) : null}
          <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs leading-relaxed text-muted">
            <Check size={15} className="shrink-0 text-primary" aria-hidden="true" /> Sem pressa. Podes ajustar tudo mais tarde.
          </p>
        </footer>
      </div>
    </main>
  )
}
