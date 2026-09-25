import { ArrowLeftRight, ChartPie, Ellipsis, House, Wallet, type LucideIcon } from 'lucide-react'

export interface NavigationItem {
  path: string
  label: string
  icon: LucideIcon
}

/** Navegação principal (docs/UX_FLOWS.md). Dívidas, Xitique, Relatórios e Configurações ficam em "Mais". */
export const navigationItems: readonly NavigationItem[] = [
  { path: '/', label: 'Início', icon: House },
  { path: '/movimentos', label: 'Movimentos', icon: ArrowLeftRight },
  { path: '/orcamentos', label: 'Orçamentos', icon: ChartPie },
  { path: '/contas', label: 'Contas', icon: Wallet },
  { path: '/mais', label: 'Mais', icon: Ellipsis },
]
