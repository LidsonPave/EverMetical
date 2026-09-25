import { Outlet } from 'react-router'
import { BottomNavigation } from './BottomNavigation'

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <main className="mx-auto w-full max-w-xl px-4 pt-6 pb-bottom-nav">
        <Outlet />
      </main>
      <BottomNavigation />
    </div>
  )
}
