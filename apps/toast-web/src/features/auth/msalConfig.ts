import {
  LogLevel,
  PublicClientApplication,
  type Configuration,
} from '@azure/msal-browser';

const tenantId = import.meta.env.VITE_AZURE_TENANT_ID ?? '';
const clientId = import.meta.env.VITE_AZURE_CLIENT_ID ?? '';

export const isMsalConfigured = Boolean(tenantId && clientId);

export const API_SCOPE = clientId ? `api://${clientId}/access_as_user` : '';

const config: Configuration = {
  auth: {
    clientId,
    authority: tenantId ? `https://login.microsoftonline.com/${tenantId}` : '',
    redirectUri: typeof window !== 'undefined' ? window.location.origin : '/',
    postLogoutRedirectUri: typeof window !== 'undefined' ? window.location.origin : '/',
  },
  cache: {
    cacheLocation: 'localStorage',
  },
  system: {
    // In dev, log the built /authorize URL and every step of the redirect so a
    // `timed_out (failed_to_redirect)` can be told apart from a config problem:
    // if "Navigate to:" is logged, MSAL did its job and the browser is what
    // failed to leave the page (network, proxy or an extension blocking it).
    loggerOptions: import.meta.env.DEV
      ? {
          logLevel: LogLevel.Verbose,
          piiLoggingEnabled: true,
          loggerCallback: (level, message) => {
            if (level === LogLevel.Error) console.error('[MSAL]', message);
            else console.debug('[MSAL]', message);
          },
        }
      : undefined,
  },
};

export const msalInstance = new PublicClientApplication(config);
