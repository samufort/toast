import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MsalProvider, useMsal } from '@azure/msal-react';
import {
  BrowserAuthError,
  InteractionRequiredAuthError,
} from '@azure/msal-browser';
import { API_SCOPE, isMsalConfigured, msalInstance } from './msalConfig';
import { ApiError, getMe, setAccessTokenGetter } from '@/shared/api/api';
import { hasPermission, type AuthUser, type Permission } from '@abritek/toast-shared';

type Status =
  | 'initializing'
  | 'unauthenticated'
  | 'admitting'
  | 'admitted'
  | 'rejected'
  | 'error';

type AuthContextValue = {
  status: Status;
  user: AuthUser | null;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refetch: () => Promise<void>;
  hasPermission: (p: Permission) => boolean;
  isMsalConfigured: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * MSAL's redirect promises never resolve on success — the page unloads instead.
 * A rejection is therefore either a real failure, or `timed_out` meaning the
 * browser was still on our page 30s after `window.location.assign()` (hung
 * network, proxy or an extension blocking login.microsoftonline.com).
 */
function authErrorMessage(e: unknown): string {
  if (e instanceof BrowserAuthError && e.errorCode === 'timed_out') {
    return "La redirection vers Microsoft n’a pas abouti. Vérifiez votre connexion réseau, votre VPN ou les extensions de blocage, puis réessayez.";
  }
  return (e as Error).message;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

function InnerProvider({ children }: { children: ReactNode }) {
  const { instance, accounts } = useMsal();
  const [status, setStatus] = useState<Status>('initializing');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const signingInRef = useRef(false);

  useEffect(() => {
    setAccessTokenGetter(async () => {
      const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
      if (!account) return null;
      try {
        const r = await instance.acquireTokenSilent({ account, scopes: [API_SCOPE] });
        return r.accessToken;
      } catch (e) {
        if (e instanceof InteractionRequiredAuthError) {
          // Fall back to a full redirect — session is past silent renewal.
          await instance.acquireTokenRedirect({ scopes: [API_SCOPE], account });
          return null;
        }
        throw e;
      }
    });
  }, [instance]);

  const admit = useCallback(async () => {
    if (!isMsalConfigured) {
      setStatus('error');
      setError(
        'Authentification Microsoft non configurée. Définissez VITE_AZURE_TENANT_ID et VITE_AZURE_CLIENT_ID.',
      );
      return;
    }
    const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
    if (!account) {
      setUser(null);
      setStatus('unauthenticated');
      return;
    }
    if (!instance.getActiveAccount()) instance.setActiveAccount(account);

    setStatus('admitting');
    setError(null);
    try {
      const me = await getMe();
      setUser(me);
      setStatus('admitted');
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setUser(null);
        setStatus('rejected');
        setError(e.message);
        return;
      }
      setStatus('error');
      setError((e as Error).message);
    }
  }, [instance]);

  useEffect(() => {
    void admit();
  }, [admit, accounts.length]);

  const signIn = useCallback(async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setError(null);
    try {
      // Redirect flow: this navigates the page away and the response is
      // processed by handleRedirectPromise() in main.tsx on the way back.
      await instance.loginRedirect({ scopes: [API_SCOPE] });
    } catch (e) {
      console.error('[MSAL] loginRedirect failed', e);
      signingInRef.current = false;
      setStatus('error');
      setError(authErrorMessage(e));
    }
  }, [instance]);

  const signOut = useCallback(async () => {
    setUser(null);
    setStatus('unauthenticated');
    try {
      await instance.logoutRedirect();
    } catch (e) {
      // Same navigate-and-wait mechanism as loginRedirect: don't let a
      // `timed_out` surface as an unhandled rejection.
      console.error('[MSAL] logoutRedirect failed', e);
    }
  }, [instance]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      error,
      signIn,
      signOut,
      refetch: admit,
      hasPermission: (p) => hasPermission(user, p),
      isMsalConfigured,
    }),
    [status, user, error, signIn, signOut, admit],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <MsalProvider instance={msalInstance}>
      <InnerProvider>{children}</InnerProvider>
    </MsalProvider>
  );
}
