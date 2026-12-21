import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  CirclePlus,
  Star,
  Target,
  TriangleAlert,
  Wallet,
  ArrowLeftRight,
  ShoppingBasket,
  type LucideIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { useOptionalSettings } from '../../app/providers/SettingsContext'
import { Avatar } from '../../components/ui/Avatar'
import { formatMoney } from '../../domain/money'
import { envelopeLimitTip } from '../../domain/evi/budgetInsight'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import type { HistoryEntry } from '../../domain/history/history'
import { useLedger } from '../transactions/useLedger'
import { EviCard } from '../evi/EviCard'
import { useEvi } from '../evi/useEvi'
import { buildHomeData, type HomeAlert } from './homeData'
import { nextStepForHome } from './nextStep'

function inDays(days: number): string {
  return days === 0 ? 'hoje' : `em ${days} ${days === 1 ? 'dia' : 'dias'}`
}

interface AlertView {
  icon: LucideIcon
  color: string
  text: string
  action: string
  to: string
}
function alertView(alert: HomeAlert): AlertView {
  switch (alert.kind) {
    case 'overspent':
      return {
        icon: TriangleAlert,
        color: 'text-danger',
        text: `${alert.categoryName}: gastaste ${formatMoney(alert.amount)} a mais.`,
        action: 'Cobrir',
        to: '/orcamentos',
      }
    case 'negativeAccount':
      return {
        icon: TriangleAlert,
        color: 'text-danger',
        text: `${alert.accountName} está com ${formatMoney(-alert.amount)}.`,
        action: 'Corrigir',
        to: '/contas',
      }
    case 'debt':
      return {
        icon: CalendarClock,
        color: 'text-warning',
        text:
          alert.direction === 'payable'
            ? `Pagamento a ${alert.personName} vence ${inDays(alert.daysToDue)}.`
            : `${alert.personName} tem um pagamento pendente.`,
        action: 'Ver',
        to: '/mais/dividas',
      }
    case 'xitique':
      return {
        icon: CalendarClock,
        color: 'text-warning',
        text: `Xitique ${alert.groupName}: tens uma quota a acompanhar.`,
        action: 'Ver',
        to: '/mais/xitique',
      }
    case 'xitiqueTurn':
      return {
        icon: Star,
        color: 'text-primary',
        text: `A tua vez no Xitique ${alert.groupName} está próxima.`,
        action: 'Ver',
        to: '/mais/xitique',
      }
    case 'goals':
      return {
        icon: Target,
        color: 'text-warning',
        text: `${alert.count} ${alert.count === 1 ? 'meta precisa' : 'metas precisam'} de atenção.`,
        action: 'Ver',
        to: '/orcamentos',
      }
  }
}

function RecentItem({ entry }: { entry: HistoryEntry }) {
  const positive = entry.kind !== 'transfer' && entry.amount > 0
  const Icon =
    entry.kind === 'transfer' ? ArrowLeftRight : positive ? ArrowDownLeft : ShoppingBasket
  return (
    <li className="flex items-center gap-3 py-3">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${positive ? 'bg-primary/10 text-primary' : 'bg-background text-muted'}`}
      >
        <Icon aria-hidden="true" size={21} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{entry.title}</p>
        <p className="truncate text-sm text-muted">{entry.detail}</p>
      </div>
      <span className={`shrink-0 font-semibold ${positive ? 'text-primary' : ''}`}>
        {positive ? '+' : ''}
        {formatMoney(entry.amount)}
      </span>
    </li>
  )
}

/** Início compacto: uma acção clara primeiro, pormenores nos ecrãs próprios. */
export function HomeScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const settings = useOptionalSettings()?.settings
  const name = settings?.displayName
  const { state } = useLedger(context)
  const evi = useEvi(context)
  const summary = useMemo(
    () => (state.status === 'ready' ? buildHomeData(state.ledger) : null),
    [state],
  )
  const nextStep = summary ? nextStepForHome(summary) : null
  const firstAlert = summary?.alerts[0]
  const alert = firstAlert ? alertView(firstAlert) : null
  const AlertIcon = alert?.icon
  // O Início já tem orientações e alertas prioritários: a Evi não os duplica.
  const advice =
    state.status === 'ready' && !nextStep && !firstAlert
      ? evi.visible(envelopeLimitTip(state.ledger))
      : null
  return (
    <>
      <header className="mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">EverMetical</p>
          <h1 className="text-xl font-bold">
            {name ? `Olá, ${name}!` : 'Olá!'} <span aria-hidden="true">👋</span>
          </h1>
        </div>
        <Link
          to="/mais/configuracoes"
          aria-label="Perfil e configurações"
          className="rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Avatar name={name} photo={settings?.avatar} />
        </Link>
      </header>
      {state.status === 'error' ? (
        <p role="alert" className="rounded-2xl bg-surface p-4 text-danger">
          Não foi possível carregar os saldos. Os teus dados continuam no dispositivo.
        </p>
      ) : null}
      {summary ? (
        <div className="flex flex-col gap-4">
          <section
            aria-label="Total nas contas"
            className="rounded-3xl bg-brand-petrol p-5 text-on-petrol shadow-sm"
          >
            <div className="flex items-center gap-2 text-sm opacity-90">
              <Wallet aria-hidden="true" size={18} />
              Tens no total
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight">{formatMoney(summary.total)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link
                to="/orcamentos"
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-highlight"
              >
                Ver envelopes <ChevronRight size={17} aria-hidden="true" />
              </Link>
              <Link
                to="/contas"
                className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-on-petrol"
              >
                Ver contas <ChevronRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </section>
          <div className="grid grid-cols-2 gap-3" aria-label="Resumo deste mês">
            <div className="rounded-2xl border border-border bg-surface p-3.5">
              <p className="flex items-center gap-1 text-sm text-muted">
                <ArrowDownLeft size={17} aria-hidden="true" className="text-primary" />
                Recebi
              </p>
              <p className="mt-2 text-base font-bold text-primary">
                {formatMoney(summary.incomeThisMonth)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-3.5">
              <p className="flex items-center gap-1 text-sm text-muted">
                <ArrowUpRight size={17} aria-hidden="true" className="text-danger" />
                Gastei
              </p>
              <p className="mt-2 text-base font-bold">{formatMoney(summary.spentThisMonth)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/adicionar?tipo=receita"
              className="flex min-h-15 items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary/10 px-2 text-center font-bold text-primary"
            >
              <ArrowDownLeft size={21} aria-hidden="true" />
              Nova receita
            </Link>
            <Link
              to="/adicionar"
              className="flex min-h-15 items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-2 text-center font-bold"
            >
              <CirclePlus size={21} aria-hidden="true" />
              Nova despesa
            </Link>
          </div>
          {nextStep ? (
            <section
              aria-label="O próximo passo"
              className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Target size={19} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold">{nextStep.title}</h2>
                  <p className="mt-0.5 text-sm text-muted">{nextStep.detail}</p>
                  <Link
                    to={nextStep.to}
                    className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-bold text-primary"
                  >
                    {nextStep.action} <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          ) : null}
          {firstAlert && alert && AlertIcon ? (
            <section
              className="rounded-2xl border border-border bg-surface px-4 py-3"
              aria-label="Precisa de atenção"
            >
              <p className="mb-2 flex items-center gap-2 font-bold">
                <TriangleAlert size={17} className="text-warning" aria-hidden="true" />
                Precisa de atenção
              </p>
              <div className="flex items-center gap-2 text-sm">
                <AlertIcon size={19} aria-hidden="true" className={alert.color} />
                <span className="min-w-0 flex-1">{alert.text}</span>
                <Link
                  to={alert.to}
                  className="min-h-11 shrink-0 content-center font-semibold text-primary"
                >
                  {alert.action}
                </Link>
              </div>
            </section>
          ) : null}
          {advice ? <EviCard message={advice} onDismiss={evi.dismiss} /> : null}
          <section className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">Últimos movimentos</h2>
              <Link
                to="/movimentos"
                className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
              >
                Ver todos <ChevronRight size={17} aria-hidden="true" />
              </Link>
            </div>
            {summary.recent.length ? (
              <ul className="divide-y divide-border">
                {summary.recent.map((entry) => (
                  <RecentItem key={entry.id} entry={entry} />
                ))}
              </ul>
            ) : (
              <div className="py-4 text-center">
                <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <CirclePlus size={24} aria-hidden="true" />
                </div>
                <p className="font-semibold">Ainda não tens movimentos.</p>
                <p className="mt-1 text-sm text-muted">
                  Começa por registar a tua primeira receita ou despesa.
                </p>
                <Link
                  to="/adicionar"
                  className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-bold text-on-accent"
                >
                  Registar agora
                </Link>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </>
  )
}
