import { NavLink, Outlet } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';

export function AppShell({ children }: { children?: ReactNode }) {
  const { user, hasPermission, signOut } = useAuth();
  const canManageAssetTypes = hasPermission('ASSET_TYPE_MANAGE');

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
          {canManageAssetTypes && (
            <NavLink
              to="/admin/asset-types"
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              Types d’actifs
            </NavLink>
          )}
          {user?.isAdmin && (
            <>
              <NavLink
                to="/admin/teams"
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                Équipes
              </NavLink>
              <NavLink
                to="/admin/users"
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                Utilisateurs
              </NavLink>
            </>
          )}
        </nav>
        {user && (
          <div className="app-header__user">
            <span className="app-header__user-name">
              {user.displayName ?? user.email}
              {user.isAdmin && <span className="app-header__badge">Admin</span>}
            </span>
            <button
              type="button"
              className="app-header__signout"
              onClick={() => void signOut()}
            >
              Déconnexion
            </button>
          </div>
        )}
      </header>
      <main className="app-main">
        <div className="app-container">
          {children ?? <Outlet />}
        </div>
      </main>
    </div>
  );
}
