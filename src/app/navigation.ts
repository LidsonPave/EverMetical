import { CirclePlus, Ellipsis, House, List, Target, type LucideIcon } from 'lucide-react'

export interface NavigationItem {
  path: string
  label: string
  icon: LucideIcon
}

/** Cinco destinos simples. Contas, Dívidas e restantes módulos estão em Mais. */
export const navigationItems: readonly NavigationItem[] = [
  { path: '/', label: 'Início', icon: House },
  { path: '/movimentos', label: 'Histórico', icon: List },
  { path: '/adicionar', label: 'Registar', icon: CirclePlus },
  { path: '/orcamentos', label: 'Planos', icon: Target },
  { path: '/mais', label: 'Mais', icon: Ellipsis },
]
