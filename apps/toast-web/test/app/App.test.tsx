import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import type { AuthUser, Permission } from '@abritek/toast-shared';

import { App } from '@/app/App';

const msal = vi.hoisted(() => ({ accounts: [] as object[] }));

vi.mock('@azure/msal-react', () => {
  const instance = {
    getActiveAccount: () => msal.accounts[0] ?? null,
    getAllAccounts: () => msal.accounts,
    acquireTokenSilent: () => Promise.resolve({ accessToken: 'token' }),
  };
  return {
    MsalProvider: ({ children }: { children: ReactNode }) => children,
    useMsal: () => ({ instance, accounts: msal.accounts, inProgress: 'none' }),
  };
});

const signInAs = (permissions: Permission[]) => {
  const user: AuthUser = {
    id: 'u1',
    email: 'tech@example.test',
    displayName: 'Tech',
    isAdmin: false,
    permissions,
  };
  msal.accounts = [{ username: user.email }];
  vi.stubGlobal('fetch', (url: string) =>
    Promise.resolve(
      Response.json(
        url === '/api/auth/me'
          ? user
          : url.startsWith('/api/dashboard')
            ? { generatedAt: '', months: 12, physical: null, software: null, tasks: null }
            : [],
      ),
    ),
  );
};

afterEach(() => {
  msal.accounts = [];
  vi.unstubAllGlobals();
});

it('asks visitors to sign in', async () => {
  render(<App />);
  expect(await screen.findByRole('button', { name: /connecter avec Microsoft/ })).toBeVisible();
});

it('shows only the sections the user can open', async () => {
  signInAs(['TASK_READ_OWN']);
  render(<App />);
  expect(await screen.findByRole('link', { name: 'Tâches' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Actifs physiques' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Utilisateurs' })).not.toBeInTheDocument();
});
