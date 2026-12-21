import { lazy, Suspense, type ReactNode } from 'react'
import { createHashRouter, Navigate, type RouteObject } from 'react-router'
import { AppShell } from '../components/ui/AppShell'
import { HomeScreen } from '../features/dashboard/HomeScreen'

// Ecrãs secundários são carregados só quando necessários. O Início mantém carregamento imediato.
const TransactionsScreen = lazy(() =>
  import('../features/transactions/TransactionsScreen').then((m) => ({
    default: m.TransactionsScreen,
  })),
)
const BudgetsScreen = lazy(() =>
  import('../features/budgets/BudgetsScreen').then((m) => ({ default: m.BudgetsScreen })),
)
const AccountsScreen = lazy(() =>
  import('../features/accounts/AccountsScreen').then((m) => ({ default: m.AccountsScreen })),
)
const MoreScreen = lazy(() =>
  import('../features/more/MoreScreen').then((m) => ({ default: m.MoreScreen })),
)
const DebtsScreen = lazy(() =>
  import('../features/debts/DebtsScreen').then((m) => ({ default: m.DebtsScreen })),
)
const XitiqueScreen = lazy(() =>
  import('../features/xitique/XitiqueScreen').then((m) => ({ default: m.XitiqueScreen })),
)
const SavingsScreen = lazy(() =>
  import('../features/savings/SavingsScreen').then((m) => ({ default: m.SavingsScreen })),
)
const ChallengeScreen = lazy(() =>
  import('../features/savings/ChallengeScreen').then((m) => ({ default: m.ChallengeScreen })),
)
const ChallengeHistoryScreen = lazy(() =>
  import('../features/savings/ChallengeHistoryScreen').then((m) => ({
    default: m.ChallengeHistoryScreen,
  })),
)
const ReportsScreen = lazy(() =>
  import('../features/reports/ReportsScreen').then((m) => ({ default: m.ReportsScreen })),
)
const SettingsScreen = lazy(() =>
  import('../features/settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
)
const GuidedDistributionScreen = lazy(() =>
  import('../features/evi/GuidedDistributionScreen').then((m) => ({
    default: m.GuidedDistributionScreen,
  })),
)
const PasteSmsScreen = lazy(() =>
  import('../features/sms/PasteSmsScreen').then((m) => ({ default: m.PasteSmsScreen })),
)
const AddTransactionScreen = lazy(() =>
  import('../features/transactions/AddTransactionScreen').then((m) => ({
    default: m.AddTransactionScreen,
  })),
)
const EditTransactionScreen = lazy(() =>
  import('../features/transactions/AddTransactionScreen').then((m) => ({
    default: m.EditTransactionScreen,
  })),
)

function Deferred({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div role="status" className="px-4 py-5 text-sm text-muted">
          A abrir…
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomeScreen /> },
      {
        path: 'movimentos',
        element: (
          <Deferred>
            <TransactionsScreen />
          </Deferred>
        ),
      },
      {
        path: 'orcamentos',
        element: (
          <Deferred>
            <BudgetsScreen />
          </Deferred>
        ),
      },
      {
        path: 'contas',
        element: (
          <Deferred>
            <AccountsScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais',
        element: (
          <Deferred>
            <MoreScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/dividas',
        element: (
          <Deferred>
            <DebtsScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/xitique',
        element: (
          <Deferred>
            <XitiqueScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/poupanca',
        element: (
          <Deferred>
            <SavingsScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/poupanca/:id',
        element: (
          <Deferred>
            <ChallengeScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/poupanca/:id/historico',
        element: (
          <Deferred>
            <ChallengeHistoryScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/relatorios',
        element: (
          <Deferred>
            <ReportsScreen />
          </Deferred>
        ),
      },
      {
        path: 'mais/configuracoes',
        element: (
          <Deferred>
            <SettingsScreen />
          </Deferred>
        ),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  // Ecrã inteiro, sem a navegação inferior: registar despesa ou receita.
  {
    path: '/adicionar',
    element: (
      <Deferred>
        <AddTransactionScreen />
      </Deferred>
    ),
  },
  {
    path: '/editar/:id',
    element: (
      <Deferred>
        <EditTransactionScreen />
      </Deferred>
    ),
  },
  // Distribuição guiada com a Evi (D58).
  {
    path: '/distribuir',
    element: (
      <Deferred>
        <GuidedDistributionScreen />
      </Deferred>
    ),
  },
  // Colar SMS (D59): o texto só vive neste ecrã.
  {
    path: '/colar-sms',
    element: (
      <Deferred>
        <PasteSmsScreen />
      </Deferred>
    ),
  },
]

/** Rotas com hash (D44): funcionam em qualquer alojamento estático. */
export const router = createHashRouter(routes)
