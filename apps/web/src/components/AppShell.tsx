import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import { ToastViewport } from '../lib/toast-context';
import { useAuth } from '../auth/AuthProvider';
import { useTaskAccess } from '../lib/task-access';
import { useManagedTeams } from '../lib/teams-context';

export function AppShell({ children }: { children?: ReactNode }) {
  const { user, hasPermission, signOut } = useAuth();
  const canManageAssetTypes = hasPermission('ASSET_TYPE_MANAGE');
  const canReadAssets = hasPermission('PHYSICAL_ASSET_READ');
  const { canEnter: canSeeTasks } = useTaskAccess();
  const canSeeTeams = useManagedTeams().teams.length > 0 || !!user?.isAdmin;
  const canReadSoftware = hasPermission('SOFTWARE_ASSET_READ');
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  // Close the mobile menu after navigating.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/" className="app-header__brand">
          Toast
        </NavLink>
        <span className="app-header__tag">Gestion d’actifs</span>
        <button
          type="button"
          className="app-header__menu-btn"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={menuOpen}
          aria-controls="app-nav"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span className="app-header__burger" aria-hidden />
        </button>
        <nav id="app-nav" className={`app-header__nav ${menuOpen ? 'is-open' : ''}`} aria-label="Navigation principale">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
            Tableau de bord
          </NavLink>
          {canReadAssets && (
            <NavLink
              to="/assets"
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              Actifs physiques
            </NavLink>
          )}
          {canReadSoftware && (
            <NavLink
              to="/software"
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              Actifs logiciels
            </NavLink>
          )}
          {canSeeTasks && (
            <NavLink
              to="/tasks"
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              Tâches
            </NavLink>
          )}
          {canManageAssetTypes && (
            <NavLink
              to="/admin/asset-types"
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              Types d’actifs
            </NavLink>
          )}
          {canSeeTeams && (
            <NavLink
              to="/admin/teams"
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              Équipes
            </NavLink>
          )}
          {user?.isAdmin && (
            <>
              <NavLink
                to="/admin/users"
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                Utilisateurs
              </NavLink>
            </>
          )}
          {user && (
            <div className="app-header__nav-user">
              <span>{user.displayName ?? user.email}</span>
              <button type="button" className="app-header__signout" onClick={() => void signOut()}>
                Déconnexion
              </button>
            </div>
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
      <ToastViewport />
    </div>
  );
}
