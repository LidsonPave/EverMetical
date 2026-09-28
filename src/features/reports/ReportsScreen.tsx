import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { MonthNav } from '../../components/ui/MonthNav'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { addMonths, formatMonthName, monthOf, type Month } from '../../domain/dates'
import { formatMoney, type Centavos } from '../../domain/money'
import {
  buildMonthReport,
  monthTrend,
  type AmountLine,
  type ReportInput,
} from '../../domain/reports/monthReport'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { screenTip } from '../../domain/evi/guideEngine'
import { EviCard } from '../evi/EviCard'
import { useEvi } from '../evi/useEvi'
import { useLedger } from '../transactions/useLedger'

const CARD = 'flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4'

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={CARD}>
      <h2 className="font-bold">{title}</h2>
      {children}
    </section>
  )
}

/** Barra horizontal: o valor está sempre escrito ao lado (a barra só ajuda a comparar). */
function Bar({ ratio, tone }: { ratio: number; tone: 'primary' | 'danger' | 'secondary' }) {
  const color = { primary: 'bg-primary', danger: 'bg-danger', secondary: 'bg-secondary' }[tone]
  const percent = Math.max(0, Math.min(1, ratio)) * 100
  return (
    <span aria-hidden="true" className="block h-2.5 overflow-hidden rounded-full bg-border/60">
      <span
        className={`block h-full rounded-full ${color}`}
        style={{ width: `${percent > 0 ? Math.max(percent, 2) : 0}%` }}
      />
    </span>
  )
}

function percentText(share: number): string {
  return `${Math.round(share * 100)}%`
}

function comparison(spent: Centavos, previous: Centavos, previousMonth: Month): string | null {
  if (previous === 0 && spent === 0) return null
  const name = formatMonthName(previousMonth)
  if (previous === 0) return `Em ${name} não registaste gastos.`
  const difference = spent - previous
  if (difference === 0) return `Gastaste o mesmo que em ${name}.`
  return difference < 0
    ? `Gastaste menos ${formatMoney(-difference)} do que em ${name}.`
    : `Gastaste mais ${formatMoney(difference)} do que em ${name}.`
}

function Lines({
  lines,
  tone,
  onOpen,
}: {
  lines: AmountLine[]
  tone: 'primary' | 'danger'
  onOpen?: (categoryId: string) => void
}) {
  return (
    <ul className="flex flex-col gap-3">
      {lines.map((line) => {
        const content = (
          <span className="flex w-full flex-col gap-1.5">
            <span className="flex items-baseline gap-2">
              <span className="grow truncate font-medium">{line.name}</span>
              <span className="shrink-0 font-semibold">{formatMoney(line.amount)}</span>
              <span className="w-10 shrink-0 text-right text-sm text-muted">
                {percentText(line.share)}
              </span>
              {onOpen && line.categoryId ? (
                <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-muted" />
              ) : null}
            </span>
            <Bar ratio={line.share} tone={tone} />
          </span>
        )
        const id = line.categoryId
        return (
          <li key={id ?? line.name}>
            {onOpen && id ? (
              <button
                type="button"
                onClick={() => onOpen(id)}
                className="flex w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className={strong ? 'font-semibold' : 'text-muted'}>{label}</span>
      <span className={strong ? 'text-lg font-bold' : 'font-semibold'}>{value}</span>
    </p>
  )
}

/** Relatórios (RF17, D57): resumo do mês, onde gastaste, evolução, orçamento, Xitique e dívidas. */
export function ReportsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const evi = useEvi(context)
  const [viewMonth, setViewMonth] = useState<Month | null>(null)
  const navigate = useNavigate()

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir os relatórios"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') {
    return <ScreenHeader title="Relatórios" />
  }

  const { ledger } = state
  const tip = evi.visible(screenTip('reports', ledger, evi.state))
  const currentMonth = monthOf(ledger.snapshot.today)
  const month = viewMonth ?? currentMonth
  const firstMonth = ledger.snapshot.transactions
    .map((transaction) => monthOf(transaction.date))
    .reduce((earliest, item) => (item < earliest ? item : earliest), currentMonth)
  const input: ReportInput = {
    snapshot: ledger.snapshot,
    categories: ledger.categories,
    debts: ledger.debts,
  }
  const report = buildMonthReport(input, month)
  const trend = monthTrend(input, month)
  const trendMax = Math.max(1, ...trend.flatMap((item) => [item.income, item.spent]))
  const name = formatMonthName(month)
  const compared = comparison(report.spent, report.previous.spent, report.previous.month)
  const { xitique, debts, budget } = report
  const hasXitique = xitique.paid > 0 || xitique.received > 0
  const hasDebts = debts.paid + debts.lent + debts.borrowed + debts.returned > 0

  const openCategory = (categoryId: string) => {
    void navigate('/movimentos', {
      state: {
        filters: {
          categoryId,
          period:
            month === currentMonth
              ? 'thisMonth'
              : month === addMonths(currentMonth, -1)
                ? 'lastMonth'
                : null,
        },
      },
    })
  }

  return (
    <>
      <ScreenHeader title="Relatórios" />
      {tip ? (
        <div className="mb-4">
          <EviCard message={tip} onDismiss={evi.dismiss} />
        </div>
      ) : null}
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        min={firstMonth}
        max={currentMonth}
        onChange={(next) => setViewMonth(next === currentMonth ? null : next)}
        label="Mês do relatório"
      />

      {!report.hasActivity ? (
        <p className="rounded-2xl border border-border bg-surface p-4 text-muted">
          Ainda não há movimentos em {name}. Quando registares receitas e despesas, o resumo aparece
          aqui.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <Card title={`Resumo de ${name}`}>
            <Row label="Entrou" value={formatMoney(report.income)} />
            <Row label="Saiu" value={formatMoney(report.spent)} />
            <div className="border-t border-border pt-3">
              <Row
                label={report.balance >= 0 ? 'Sobrou' : 'Gastaste mais do que entrou'}
                value={formatMoney(Math.abs(report.balance))}
                strong
              />
            </div>
            {compared ? <p className="text-sm text-muted">{compared}</p> : null}
            <p className="text-sm text-muted">
              "Entrou" são só receitas e "Saiu" só os gastos do dia-a-dia: Xitique, dívidas, saldos
              iniciais e correcções ficam de fora.
            </p>
          </Card>

          <Card title="Onde gastaste">
            {report.spending.length > 0 ? (
              <Lines lines={report.spending} tone="danger" onOpen={openCategory} />
            ) : (
              <p className="text-muted">Sem gastos em {name}.</p>
            )}
          </Card>

          {report.incomeSources.length > 0 ? (
            <Card title="De onde veio o dinheiro">
              <Lines lines={report.incomeSources} tone="primary" />
            </Card>
          ) : null}

          <Card title="Últimos 6 meses">
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-3 rounded-full bg-primary" />
                Entrou
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-3 rounded-full bg-danger" />
                Saiu
              </span>
            </p>
            <ul className="flex flex-col gap-3">
              {trend.map((item) => (
                <li key={item.month} className="flex flex-col gap-1">
                  <span className={`text-sm ${item.month === month ? 'font-bold' : 'font-medium'}`}>
                    {formatMonthName(item.month)}
                  </span>
                  <span className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                    <Bar ratio={item.income / trendMax} tone="primary" />
                    <span className="text-right text-sm">Entrou {formatMoney(item.income)}</span>
                    <Bar ratio={item.spent / trendMax} tone="danger" />
                    <span className="text-right text-sm">Saiu {formatMoney(item.spent)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title={`Orçamento de ${name}`}>
            <Row label="Distribuíste" value={formatMoney(budget.assigned)} />
            {budget.goalsTotal > 0 ? (
              <Row label="Metas cumpridas" value={`${budget.goalsMet} de ${budget.goalsTotal}`} />
            ) : null}
            {budget.overspent.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <p className="font-semibold text-danger">Gastaste a mais em:</p>
                <ul className="flex flex-col gap-1">
                  {budget.overspent.map((item) => (
                    <li key={item.categoryId} className="flex justify-between gap-3 text-sm">
                      <span>{item.name}</span>
                      <span className="font-semibold text-danger">
                        mais {formatMoney(item.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-muted">Nenhuma categoria passou do que tinha. ✓</p>
            )}
          </Card>

          {hasXitique ? (
            <Card title="Xitique">
              <Row label="Quotas pagas" value={formatMoney(xitique.paid)} />
              <Row label="Recebeste" value={formatMoney(xitique.received)} />
              <p className="text-sm text-muted">
                É poupança em grupo: fica fora do Entrou e do Saiu.
              </p>
            </Card>
          ) : null}

          {hasDebts ? (
            <Card title="Dívidas">
              {debts.paid > 0 ? <Row label="Pagaste" value={formatMoney(debts.paid)} /> : null}
              {debts.borrowed > 0 ? (
                <Row label="Pediste emprestado" value={formatMoney(debts.borrowed)} />
              ) : null}
              {debts.lent > 0 ? <Row label="Emprestaste" value={formatMoney(debts.lent)} /> : null}
              {debts.returned > 0 ? (
                <Row label="Devolveram-te" value={formatMoney(debts.returned)} />
              ) : null}
              <p className="text-sm text-muted">
                Dinheiro que vai e volta: fica fora do Entrou e do Saiu.
              </p>
            </Card>
          ) : null}
        </div>
      )}
    </>
  )
}
