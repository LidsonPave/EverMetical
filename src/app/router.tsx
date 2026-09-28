import { createHashRouter, Navigate, type RouteObject } from 'react-router'
import { AppShell } from '../components/ui/AppShell'
import { AccountsScreen } from '../features/accounts/AccountsScreen'
import { BudgetsScreen } from '../features/budgets/BudgetsScreen'
import { HomeScreen } from '../features/dashboard/HomeScreen'
import { DebtsScreen } from '../features/debts/DebtsScreen'
import { GuidedDistributionScreen } from '../features/evi/GuidedDistributionScreen'
import { MoreScreen } from '../features/more/MoreScreen'
import { PasteSmsScreen } from '../features/sms/PasteSmsScreen'
import { ReportsScreen } from '../features/reports/ReportsScreen'
import { SettingsScreen } from '../features/settings/SettingsScreen'
import {
  AddTransactionScreen,
  EditTransactionScreen,
} from '../features/transactions/AddTransactionScreen'
import { TransactionsScreen } from '../features/transactions/TransactionsScreen'
import { XitiqueScreen } from '../features/xitique/XitiqueScreen'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'movimentos', element: <TransactionsScreen /> },
      { path: 'orcamentos', element: <BudgetsScreen /> },
      { path: 'contas', element: <AccountsScreen /> },
      { path: 'mais', element: <MoreScreen /> },
      { path: 'mais/dividas', element: <DebtsScreen /> },
      { path: 'mais/xitique', element: <XitiqueScreen /> },
      { path: 'mais/relatorios', element: <ReportsScreen /> },
      { path: 'mais/configuracoes', element: <SettingsScreen /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  // Ecrã inteiro, sem a navegação inferior: registar despesa ou receita.
  { path: '/adicionar', element: <AddTransactionScreen /> },
  { path: '/editar/:id', element: <EditTransactionScreen /> },
  // Distribuição guiada com a Evi (D58).
  { path: '/distribuir', element: <GuidedDistributionScreen /> },
  // Colar SMS (D59): o texto só vive neste ecrã.
  { path: '/colar-sms', element: <PasteSmsScreen /> },
]

/** Rotas com hash (D44): funcionam em qualquer alojamento estático. */
export const router = createHashRouter(routes)
