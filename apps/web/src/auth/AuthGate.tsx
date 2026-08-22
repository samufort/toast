import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, error, signIn, signOut } = useAuth();

  if (status === 'initializing' || status === 'admitting') {
    return (
      <div className="auth-screen">
        <div className="auth-screen__card">
          <span className="spinner" />
          <p>Chargement…</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="auth-screen">
        <div className="auth-screen__card">
          <div className="auth-screen__brand">Toast</div>
          <p className="auth-screen__lead">
            Gestion d’actifs IT — connexion requise.
          </p>
          <button
            type="button"
            className="btn btn--primary auth-screen__cta"
            onClick={() => void signIn()}
          >
            Se connecter avec Microsoft
          </button>
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    return (
      <div className="auth-screen">
        <div className="auth-screen__card">
          <div className="auth-screen__brand">Toast</div>
          <h2>Accès non autorisé</h2>
          <p className="auth-screen__lead">
            Votre compte n’est pas autorisé à utiliser Toast. Contactez un
            administrateur pour obtenir un accès.
          </p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void signOut()}
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="auth-screen">
        <div className="auth-screen__card">
          <div className="auth-screen__brand">Toast</div>
          <h2>Erreur d’authentification</h2>
          <p className="auth-screen__lead">{error ?? 'Erreur inconnue.'}</p>
          <button
            type="button"
            className="btn btn--primary auth-screen__cta"
            onClick={() => void signIn()}
          >
            Réessayer
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void signOut()}
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
