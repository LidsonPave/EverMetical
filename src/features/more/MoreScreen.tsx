import {
  ChevronRight,
  HandCoins,
  PiggyBank,
  Settings,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { ScreenHeader } from '../../components/ui/ScreenHeader'

interface MoreItem {
  label: string
  description: string
  icon: LucideIcon
  to?: string
}

const ITEMS: readonly MoreItem[] = [
  {
    label: 'Contas e carteiras',
    description: 'M-Pesa, e-Mola, banco e dinheiro físico.',
    icon: Wallet,
    to: '/contas',
  },
  {
    label: 'Dívidas',
    description: 'Quem te deve e a quem deves.',
    icon: HandCoins,
    to: '/mais/dividas',
  },
  {
    label: 'Xitique',
    description: 'Poupança em grupo: quotas e a tua vez.',
    icon: Users,
    to: '/mais/xitique',
  },
  {
    label: 'Poupança',
    description: 'Desafios de quadrados para juntar dinheiro.',
    icon: PiggyBank,
    to: '/mais/poupanca',
  },
  {
    label: 'Relatórios',
    description: 'Quanto entrou, quanto saiu e onde gastaste.',
    icon: TrendingUp,
    to: '/mais/relatorios',
  },
  {
    label: 'Configurações',
    description: 'Perfil, tema, PIN, cópia de segurança e opinião.',
    icon: Settings,
    to: '/mais/configuracoes',
  },
]

export function MoreScreen() {
  return (
    <>
      <ScreenHeader title="Mais" />
      <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
        {ITEMS.map(({ label, description, icon: Icon, to }) => {
          const content = (
            <>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Icon aria-hidden="true" size={20} className="text-primary" />
              </span>
              <span className="flex grow flex-col">
                <span className="font-semibold">{label}</span>
                <span className="text-sm text-muted">{description}</span>
              </span>
            </>
          )
          return (
            <li key={label}>
              {to ? (
                <Link
                  to={to}
                  className="flex items-center gap-3 rounded-xl py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {content}
                  <ChevronRight aria-hidden="true" size={20} className="text-muted" />
                </Link>
              ) : (
                <div className="flex items-center gap-3 py-3.5">{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
