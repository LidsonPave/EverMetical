import {
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Wallet,
  Sparkles,
  ChartNoAxesColumnIncreasing,
  Target,
  TrendingUp,
  TrendingDown,
  PiggyBank,
} from 'lucide-react'
import './welcome.css'

const benefits = [
  {
    icon: Wallet,
    color: 'green',
    title: 'Vê os saldos num só lugar',
    description: 'Todas as tuas contas organizadas.',
  },
  {
    icon: Sparkles,
    color: 'blue',
    title: 'Regista receitas e despesas',
    description: 'Em segundos, de forma simples.',
  },
  {
    icon: ShieldCheck,
    color: 'yellow',
    title: 'Funciona mesmo sem Internet',
    description: 'Os teus dados sempre contigo.',
  },
]

export function WelcomeStep({
  onStart,
  onAdvanced,
}: {
  onStart: () => void
  onAdvanced?: () => void
}) {
  return (
    <main className="ever-welcome">
      <div className="ever-welcome-shell">
        <div className="ever-welcome-orb" aria-hidden="true" />
        <header className="ever-welcome-brand">
          <img src="/icons/icon-192.png" alt="" />
          <div>
            <strong>
              Ever<span>Metical</span>
            </strong>
            <p>Cada metical com um propósito.</p>
          </div>
        </header>

        <section className="ever-welcome-intro" aria-labelledby="ever-welcome-title">
          <h1 id="ever-welcome-title">
            O teu dinheiro,
            <br />
            <span>mais simples.</span>
          </h1>
          <p>Sabe quanto tens, regista o que gastas e guarda dinheiro para aquilo que importa.</p>
        </section>

        <div className="ever-welcome-hero" aria-label="Ilustração do painel financeiro EverMetical">
          <div className="ever-welcome-glow" />
          <div className="ever-welcome-wave" />
          <div className="ever-welcome-float ever-welcome-float-wallet">
            <Wallet size={27} aria-hidden="true" />
          </div>
          <div className="ever-welcome-float ever-welcome-float-chart">
            <ChartNoAxesColumnIncreasing size={28} aria-hidden="true" />
          </div>
          <div className="ever-welcome-float ever-welcome-float-target">
            <Target size={28} aria-hidden="true" />
          </div>
          <div className="ever-welcome-phone">
            <div className="ever-welcome-phone-notch" />
            <div className="ever-welcome-phone-content">
              <div className="ever-welcome-phone-caption">Saldo total</div>
              <div className="ever-welcome-phone-balance">12 750,00 MT</div>
              <div className="ever-welcome-phone-trend">
                <TrendingUp size={11} /> 12% este mês
              </div>
              <div className="ever-welcome-bars" aria-hidden="true">
                {[26, 36, 31, 56, 47, 75, 52, 91, 59, 82].map((h, i) => (
                  <i key={i} style={{ height: h + '%' }} />
                ))}
              </div>
              <div className="ever-welcome-phone-row">
                <span>
                  <TrendingUp size={12} /> Receitas
                </span>
                <b>18 400,00 MT</b>
              </div>
              <div className="ever-welcome-phone-row negative">
                <span>
                  <TrendingDown size={12} /> Despesas
                </span>
                <b>-5 650,00 MT</b>
              </div>
              <div className="ever-welcome-phone-row">
                <span>
                  <PiggyBank size={12} /> Poupança
                </span>
                <b>3 200,00 MT</b>
              </div>
            </div>
          </div>
        </div>

        <section className="ever-welcome-benefits" aria-label="Vantagens do EverMetical">
          {benefits.map(({ icon: Icon, color, title, description }) => (
            <div className="ever-welcome-benefit" key={title}>
              <div className={'ever-welcome-benefit-icon ' + color}>
                <Icon size={25} aria-hidden="true" />
              </div>
              <div className="ever-welcome-benefit-copy">
                <strong>{title}</strong>
                <span>{description}</span>
              </div>
              <ChevronRight className="ever-welcome-chevron" size={19} aria-hidden="true" />
            </div>
          ))}
        </section>

        <footer className="ever-welcome-actions">
          <button type="button" onClick={onStart} className="ever-welcome-start">
            <ArrowRight size={26} aria-hidden="true" />
            <span>Começar</span>
          </button>
          {onAdvanced && (
            <button type="button" onClick={onAdvanced} className="ever-welcome-advanced">
              Configuração detalhada
            </button>
          )}
          <p>Sem complicações. Podes personalizar tudo depois.</p>
        </footer>
      </div>
    </main>
  )
}
