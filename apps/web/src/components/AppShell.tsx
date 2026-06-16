import { NavLink, Outlet } from 'react-router-dom';
import type { ReactNode } from 'react';

export function AppShell({ children }: { children?: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/" className="app-header__brand">
          Toast
        </NavLink>
        <span className="app-header__tag">Gestion d’actifs</span>
        <nav className="app-header__nav">
          <NavLink
            to="/assets"
            className={({ isActive }) => (isActive ? 'active' : '')}
          >
            Actifs physiques
          </NavLink>
        </nav>
      </header>
      <main className="app-main">
        <div className="app-container">
          {children ?? <Outlet />}
        </div>
      </main>
    </div>
  );
}
