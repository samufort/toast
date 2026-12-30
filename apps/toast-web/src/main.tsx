import { EventType, type AuthenticationResult } from '@azure/msal-browser';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { isMsalConfigured, msalInstance } from '@/features/auth';

import { App } from './app/App';

import './app/index.css';

async function bootstrap() {
  if (isMsalConfigured) {
    await msalInstance.initialize();

    // Process any pending redirect response (from loginRedirect / acquireTokenRedirect).
    // This strips the auth code from the URL hash and stores the account.
    try {
      const result = await msalInstance.handleRedirectPromise();
      if (result?.account) msalInstance.setActiveAccount(result.account);
    } catch (e) {
      console.error('[MSAL] handleRedirectPromise failed', e);
    }

    const cached = msalInstance.getAllAccounts();
    if (cached.length > 0 && !msalInstance.getActiveAccount()) {
      msalInstance.setActiveAccount(cached[0]);
    }

    msalInstance.addEventCallback((event) => {
      if (event.eventType === EventType.LOGIN_SUCCESS) {
        const payload = event.payload as AuthenticationResult | null;
        if (payload?.account) msalInstance.setActiveAccount(payload.account);
      }
      if (event.eventType === EventType.LOGOUT_SUCCESS) {
        msalInstance.setActiveAccount(null);
      }
    });
  }

  const rootEl = document.getElementById('root');
  if (!rootEl) throw new Error('Root element #root not found');

  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
