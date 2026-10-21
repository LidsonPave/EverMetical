import { ArrowRight, ShieldCheck, Wallet, Sparkles } from 'lucide-react'
import { Button } from '../../components/ui/Button'

export function WelcomeStep({ onStart, onAdvanced }: { onStart: () => void; onAdvanced?: () => void }) {
  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 py-10">
        <div className="flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" className="size-13 rounded-2xl" />
          <div><p className="text-xl font-bold">EverMetical</p><p className="text-sm text-muted">Cada metical com um propósito.</p></div>
        </div>
        <div className="mt-12 space-y-4">
          <div className="flex size-15 items-center justify-center rounded-3xl bg-primary/10 text-primary"><Wallet size={32} aria-hidden="true" /></div>
          <h1 className="max-w-sm text-4xl leading-tight font-bold tracking-tight">O teu dinheiro, mais simples.</h1>
          <p className="max-w-sm text-lg text-muted">Sabe quanto tens, regista o que gastas e guarda dinheiro para aquilo que importa.</p>
        </div>
        <div className="mt-9 grid gap-3">
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4"><Wallet className="text-primary" size={21} aria-hidden="true" /><span className="font-medium">Vê os saldos num só lugar</span></div>
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4"><Sparkles className="text-primary" size={21} aria-hidden="true" /><span className="font-medium">Regista receitas e despesas em segundos</span></div>
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4"><ShieldCheck className="text-primary" size={21} aria-hidden="true" /><span className="font-medium">Funciona mesmo sem Internet</span></div>
        </div>
        <div className="mt-auto space-y-3 pt-8">
          <Button onClick={onStart}>Começar <ArrowRight aria-hidden="true" size={18} /></Button>
          {onAdvanced ? <button onClick={onAdvanced} type="button" className="min-h-11 w-full font-semibold text-primary">Configuração detalhada</button> : null}
          <p className="text-center text-sm text-muted">Sem complicações. Podes personalizar tudo depois.</p>
        </div>
      </div>
    </div>
  )
}
