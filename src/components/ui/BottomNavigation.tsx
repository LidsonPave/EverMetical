import { NavLink } from 'react-router'
import { navigationItems } from '../../app/navigation'

export function BottomNavigation() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 border-t border-border bg-surface pb-safe"
    >
      <ul className="mx-auto grid h-bottom-nav max-w-xl grid-cols-5">
        {navigationItems.map(({ path, label, icon: Icon }) => (
          <li key={path} className="h-full">
            <NavLink
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex h-full flex-col items-center justify-center gap-1 text-caption focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                  isActive ? 'font-semibold text-primary' : 'font-medium text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden="true" size={24} strokeWidth={isActive ? 2.5 : 2} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
