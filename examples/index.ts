/**
 * @periodic/tungsten-client — Examples
 *
 * This file demonstrates the most common usage patterns.
 * Run individual examples by importing and calling them.
 */

import { TungstenClient } from '@periodic/tungsten-client';
import type { AuthStateData, AuthTokens, StorageAdapter } from '@periodic/tungsten-client';

// ─────────────────────────────────────────────────────────────────────────────
// Example 1: Basic Setup
// ─────────────────────────────────────────────────────────────────────────────

export function basicSetup() {
  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
  });

  // Login
  client.login({
    accessToken: 'eyJhbGciOiJIUzI1NiJ9...',
    refreshToken: 'rt_01HQ4K2N...',
  });

  // Make authenticated requests
  client.fetch('/api/me').then(res => res.json()).then(console.log);

  // Logout
  client.logout();

  return client;
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 2: State Machine Observer
// ─────────────────────────────────────────────────────────────────────────────

export function stateMachineObserver() {
  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
  });

  const unsubscribe = client.on('stateChange', (state: AuthStateData) => {
    switch (state.status) {
      case 'unauthenticated':
        console.log('→ User logged out — show login page');
        break;

      case 'authenticating':
        console.log('→ Login in progress — show loading indicator');
        break;

      case 'authenticated':
        console.log('→ Authenticated — show app', {
          expiresAt: new Date(state.expiresAt).toISOString(),
        });
        break;

      case 'refreshing':
        console.log('→ Refreshing token — keep UI running normally');
        break;

      case 'expired':
        console.log('→ Session expired — show re-login modal');
        break;

      case 'error':
        console.error('→ Auth error', state.error?.message);
        break;
    }
  });

  // Clean up when done
  return () => unsubscribe();
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 3: Custom Storage Adapter
// ─────────────────────────────────────────────────────────────────────────────

export function customStorageAdapter() {
  // In-memory storage — for testing or environments without localStorage
  const store = new Map<string, string>();

  const memoryStorage: StorageAdapter = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => { store.set(key, value); },
    removeItem: (key) => { store.delete(key); },
  };

  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
    storage: memoryStorage,
  });

  return client;
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 4: Session Storage (clears on tab close)
// ─────────────────────────────────────────────────────────────────────────────

export function sessionStorageSetup() {
  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
    storage: sessionStorage, // tokens cleared when tab closes
  });

  return client;
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 5: Short Refresh Threshold (for testing)
// ─────────────────────────────────────────────────────────────────────────────

export function shortRefreshThreshold() {
  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
    refreshThresholdMs: 5_000, // refresh 5 seconds before expiry — useful in dev
  });

  return client;
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 6: Authenticated API Client
// ─────────────────────────────────────────────────────────────────────────────

export function authenticatedApiClient() {
  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
  });

  // Wrap client.fetch with your own API conventions
  const api = {
    get: <T>(url: string): Promise<T> =>
      client.fetch(url).then(res => {
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        return res.json() as Promise<T>;
      }),

    post: <T>(url: string, body: unknown): Promise<T> =>
      client.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then(res => {
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        return res.json() as Promise<T>;
      }),

    del: (url: string): Promise<void> =>
      client.fetch(url, { method: 'DELETE' }).then(res => {
        if (!res.ok) throw new Error(`API error: ${res.status}`);
      }),
  };

  return { client, api };
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 7: Login / Logout Flow
// ─────────────────────────────────────────────────────────────────────────────

export async function loginLogoutFlow() {
  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
    onStateChange: (state) => console.log('state:', state.status),
  });

  // Simulate login request
  async function login(email: string, password: string) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) throw new Error('Login failed');

    const tokens: AuthTokens = await res.json();
    client.login(tokens); // → state: authenticated
  }

  // Logout
  function logout() {
    client.logout(); // → state: unauthenticated, other tabs notified
  }

  return { login, logout, client };
}

// ─────────────────────────────────────────────────────────────────────────────
// Example 8: Production Setup
// ─────────────────────────────────────────────────────────────────────────────

export function productionSetup() {
  const isDevelopment = typeof process !== 'undefined' && process.env.NODE_ENV === 'development';

  const client = new TungstenClient({
    refreshEndpoint: '/api/auth/refresh',
    storage: isDevelopment ? sessionStorage : localStorage,
    refreshThresholdMs: isDevelopment ? 5_000 : 60_000,
    onStateChange: (state) => {
      if (state.status === 'error') {
        // Report to error tracker
        console.error('Auth error — reporting to Sentry', state.error);
        // Sentry.captureException(state.error);
      }

      if (state.status === 'expired') {
        // Log and redirect
        console.warn('Session expired');
        // window.location.href = '/login?reason=expired';
      }
    },
  });

  return client;
}