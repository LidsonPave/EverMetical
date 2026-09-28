import {
  CalendarClock,
  ChevronRight,
  Star,
  Target,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { useOptionalSettings } from '../../app/providers/SettingsContext'
import { Avatar } from '../../components/ui/Avatar'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatMoney } from '../../domain/money'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import type { HistoryEntry } from '../../domain/history/history'
import { homeSituation } from '../../domain/evi/guideEngine'
import { EviSituationCard } from '../evi/EviSituationCard'
import { useLedger } from '../transactions/useLedger'
import { buildHomeData, type HomeAlert } from './homeData'

const CARD = 'flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4'
const SEE_ALL =
  'flex min-h-11 items-center gap-1 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary'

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

/** O texto, o ícone e o destino de cada aviso. */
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
        action: 'Corrigir saldo',
        to: '/contas',
      }
    case 'debt':
      return {
        icon: CalendarClock,
        color: alert.daysToDue < 0 ? 'text-danger' : 'text-warning',
        text:
          alert.direction === 'payable'
            ? alert.daysToDue < 0
              ? `Pagamento a ${alert.personName} está atrasado (${formatMoney(alert.amount)}).`
              : alert.daysToDue === 0
                ? `Pagamento a ${alert.personName} vence hoje (${formatMoney(alert.amount)}).`
                : `Pagamento a ${alert.personName} vence ${inDays(alert.daysToDue)}.`
            : alert.daysToDue < 0
              ? `${alert.personName} devia ter devolvido ${formatMoney(alert.amount)}.`
              : `${alert.personName} deve devolver ${formatMoney(alert.amount)} em breve.`,
        action: 'Ver',
        to: '/mais/dividas',
      }
    case 'xitique':
      return {
        icon: CalendarClock,
        color: alert.daysToDue < 0 ? 'text-danger' : 'text-warning',
        text:
          alert.daysToDue < 0
            ? `Xitique ${alert.groupName}: ${alert.count === 1 ? 'quota atrasada' : `${alert.count} quotas por pagar`} (${formatMoney(alert.amount)}).`
            : `Xitique ${alert.groupName}: quota de ${formatMoney(alert.amount)} ${inDays(alert.daysToDue)}.`,
        action: 'Ver',
        to: '/mais/xitique',
      }
    case 'xitiqueTurn':
      return {
        icon: Star,
        color: 'text-primary',
        text:
          alert.daysAway <= 0
            ? `É a tua vez no Xitique ${alert.groupName}. Já recebeste os ${formatMoney(alert.amount)}?`
            : `Recebes ${formatMoney(alert.amount)} do Xitique ${alert.groupName} ${inDays(alert.daysAway)}.`,
        action: alert.daysAway <= 0 ? 'Registar' : 'Ver',
        to: '/mais/xitique',
      }
    case 'goals':
      return {
        icon: Target,
        color: 'text-warning',
        text:
          alert.count === 1
            ? `Uma meta precisa de ${formatMoney(alert.amount)} este mês.`
            : `${alert.count} metas precisam de ${formatMoney(alert.amount)} este mês.`,
        action: 'Ver metas',
        to: '/orcamentos',
      }
  }
}

/** Um aviso (RF14): o que aconteceu, com texto e ícone, e para onde ir resolver. */
function AlertItem({ alert }: { alert: HomeAlert }) {
  const view = alertView(alert)
  const Icon = view.icon
  return (
    <li className="flex items-center gap-2.5">
      <Icon aria-hidden="true" size={20} className={`shrink-0 ${view.color}`} />
      <span className="grow text-sm">{view.text}</span>
      <Link to={view.to} className={SEE_ALL}>
        {view.action}
      </Link>
    </li>
  )
}

/** Uma linha dos últimos movimentos, com o sinal escrito (D43). */
function RecentItem({ entry }: { entry: HistoryEntry }) {
  const amount =
    entry.kind === 'transfer'
      ? formatMoney(entry.amount)
      : entry.amount < 0
        ? formatMoney(entry.amount)
        : `+${formatMoney(entry.amount)}`
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate font-semibold">{entry.title}</span>
        <span className="truncate text-sm text-muted">{entry.detail}</span>
      </span>
      <span
        className={`shrink-0 font-semibold ${
          entry.kind !== 'transfer' && entry.amount > 0 ? 'text-primary' : 'text-text'
        }`}
      >
        {amount}
      </span>
    </li>
  )
}

export function HomeScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const settings = useOptionalSettings()?.settings
  const name = settings?.displayName
  const { state } = useLedger(context)
  const summary = useMemo(
    () => (state.status === 'ready' ? buildHomeData(state.ledger) : null),
    [state],
  )
  const situation = useMemo(
    () => (state.status === 'ready' ? homeSituation(state.ledger) : null),
    [state],
  )

  return (
    <>
      <ScreenHeader
        title="Início"
        description={name ? `Olá, ${name}` : 'Cada metical com um propósito.'}
        aside={
          <Link
            to="/mais/configuracoes"
            aria-label="Perfil e configurações"
            className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Avatar name={name} photo={settings?.avatar} />
          </Link>
        }
      />

      {summary ? (
        <div className="flex flex-col gap-4">
          {situation ? <EviSituationCard message={situation} /> : null}

          {summary.alerts.length > 0 ? (
            <section className={CARD}>
              <h2 className="font-bold">Precisa de atenção</h2>
              <ul className="flex flex-col gap-2">
                {summary.alerts.map((alert, index) => (
                  <AlertItem key={`${alert.kind}-${index}`} alert={alert} />
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-label="Total nas contas" className={CARD}>
            <div className="flex items-center gap-3">
              <Wallet aria-hidden="true" size={22} className="shrink-0 text-primary" />
              <span className="flex grow flex-col">
                <span className="text-sm text-muted">Tens no total</span>
                <span className="text-xl font-bold">{formatMoney(summary.total)}</span>
              </span>
              <Link to="/contas" className={SEE_ALL}>
                Contas
                <ChevronRight aria-hidden="true" size={18} />
              </Link>
            </div>
          </section>

          {summary.recent.length > 0 ? (
            <section className={CARD}>
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Últimos movimentos</h2>
                <Link to="/movimentos" className={SEE_ALL}>
                  Ver todos
                  <ChevronRight aria-hidden="true" size={18} />
                </Link>
              </div>
              <ul className="-my-1 divide-y divide-border">
                {summary.recent.map((entry) => (
                  <RecentItem key={entry.id} entry={entry} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
