import { Outlet } from 'react-router'
import { BottomNavigation } from './BottomNavigation'

/** Um único botão Registar na navegação: sem atalhos flutuantes sobre o conteúdo. */
export function AppShell() {
  return (
    <div className="min-h-dvh">
      <main className="mx-auto w-full max-w-xl px-4 pt-4 pb-bottom-nav">
        <Outlet />
        <div aria-hidden="true" className="h-7" />
      </main>
      <BottomNavigation />
    </div>
  )
}
