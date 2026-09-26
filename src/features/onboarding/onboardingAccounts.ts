import { Landmark, Smartphone, Wallet, type LucideIcon } from 'lucide-react'
import type { AccountType } from '../../domain/models/account'

export interface OnboardingAccount {
  type: AccountType
  name: string
  hint?: string
  icon: LucideIcon
}

/** Contas propostas no passo "Quanto dinheiro tens agora?" (UX_FLOWS — Primeiro acesso). */
export const ONBOARDING_ACCOUNTS: readonly OnboardingAccount[] = [
  { type: 'cash', name: 'Carteira', hint: 'Dinheiro vivo', icon: Wallet },
  { type: 'mpesa', name: 'M-Pesa', icon: Smartphone },
  { type: 'emola', name: 'e-Mola', icon: Smartphone },
  { type: 'bank', name: 'Banco', icon: Landmark },
]
