import { Plus } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { BottomNavigation } from './BottomNavigation'

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <main className="mx-auto w-full max-w-xl px-4 pt-6 pb-bottom-nav">
        <Outlet />
        {/* Espaço para o botão Adicionar não tapar o fim da lista. */}
        <div aria-hidden="true" className="h-16" />
      </main>
      <div className="pointer-events-none fixed inset-x-0 bottom-above-nav">
        <div className="mx-auto flex max-w-xl justify-end px-4">
          <Link
            to="/adicionar"
            data-add-button
            className="pointer-events-auto flex min-h-14 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-accent shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" size={22} strokeWidth={2.5} />
            Adicionar
          </Link>
        </div>
      </div>
      <BottomNavigation />
    </div>
  )
}
