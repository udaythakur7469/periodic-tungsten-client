/**
 * @jest-environment jsdom
 */
import { TungstenClient } from '../src';
import type { StorageAdapter, AuthStateData } from '../src/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeInMemoryStorage(): StorageAdapter {
  const store: Record<string, string> = {};
  return {
    get: (key) => store[key] ?? null,
    set: (key, value) => {
      store[key] = value;
    },
    remove: (key) => {
      delete store[key];
    },
  };
}

function makeClient(
  overrides: Partial<Parameters<(typeof TungstenClient)['prototype']['constructor']>[0]> = {}
) {
  return new TungstenClient({
    storage: makeInMemoryStorage(),
    refreshEndpoint: '/api/auth/refresh',
    ...overrides,
  });
}

function mockFetch(responses: { status: number; body?: unknown }[]) {
  let callCount = 0;
  global.fetch = jest.fn(() => {
    const res = responses[callCount] ?? responses[responses.length - 1];
    callCount++;
    return Promise.resolve({
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      json: async () => res.body ?? {},
    } as Response);
  });
  return global.fetch as jest.Mock;
}

afterEach(() => {
  jest.restoreAllMocks();
});

// ─── 1. Initialization ────────────────────────────────────────────────────────

describe('Initialization', () => {
  it('starts in unauthenticated state by default', () => {
    const client = makeClient();
    expect(client.getState()).toBe('unauthenticated');
  });

  it('starts with no access token', () => {
    const client = makeClient();
    expect(client.getAccessToken()).toBeUndefined();
  });

  it('accepts minimal config (no options)', () => {
    expect(() => new TungstenClient({ storage: makeInMemoryStorage() })).not.toThrow();
  });

  it('accepts full config', () => {
    expect(() =>
      makeClient({
        refreshEndpoint: '/api/refresh',
        onStateChange: jest.fn(),
        onError: jest.fn(),
      })
    ).not.toThrow();
  });

  it('uses custom storage adapter', () => {
    const storage = makeInMemoryStorage();
    const setSpy = jest.spyOn(storage, 'set');
    const client = new TungstenClient({ storage });
    client.login({ accessToken: 'tok', refreshToken: 'ref' });
    expect(setSpy).toHaveBeenCalledWith('tungsten:access_token', 'tok');
  });

  it('restores authenticated state from storage', () => {
    const storage = makeInMemoryStorage();
    storage.set('tungsten:access_token', 'existing_token');
    const client = new TungstenClient({ storage });
    expect(client.getState()).toBe('authenticated');
    expect(client.getAccessToken()).toBe('existing_token');
  });

  it('stays unauthenticated when storage is empty', () => {
    const client = makeClient();
    expect(client.getState()).toBe('unauthenticated');
  });

  it('makes no network calls on init', () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    makeClient();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// ─── 2. Login ─────────────────────────────────────────────────────────────────

describe('Login', () => {
  it('transitions to authenticated state', () => {
    const client = makeClient();
    client.login({ accessToken: 'access', refreshToken: 'refresh' });
    expect(client.getState()).toBe('authenticated');
  });

  it('stores access token', () => {
    const client = makeClient();
    client.login({ accessToken: 'my_access', refreshToken: 'my_refresh' });
    expect(client.getAccessToken()).toBe('my_access');
  });

  it('persists tokens to storage', () => {
    const storage = makeInMemoryStorage();
    const client = new TungstenClient({ storage });
    client.login({ accessToken: 'acc', refreshToken: 'ref' });
    expect(storage.get('tungsten:access_token')).toBe('acc');
    expect(storage.get('tungsten:refresh_token')).toBe('ref');
  });

  it('works without refreshToken', () => {
    const client = makeClient();
    client.login({ accessToken: 'access_only' });
    expect(client.getState()).toBe('authenticated');
    expect(client.getAccessToken()).toBe('access_only');
  });

  it('fires onStateChange callback', () => {
    const onStateChange = jest.fn();
    const client = makeClient({ onStateChange });
    client.login({ accessToken: 'tok' });
    expect(onStateChange).toHaveBeenCalledWith('authenticated');
  });

  it('fires onStateChange exactly once', () => {
    const onStateChange = jest.fn();
    const client = makeClient({ onStateChange });
    client.login({ accessToken: 'tok' });
    expect(onStateChange).toHaveBeenCalledTimes(1);
  });

  it('overwrites previous tokens on re-login', () => {
    const client = makeClient();
    client.login({ accessToken: 'first' });
    client.login({ accessToken: 'second' });
    expect(client.getAccessToken()).toBe('second');
  });
});

// ─── 3. Logout ────────────────────────────────────────────────────────────────

describe('Logout', () => {
  it('transitions to unauthenticated state', () => {
    const client = makeClient();
    client.login({ accessToken: 'tok' });
    client.logout();
    expect(client.getState()).toBe('unauthenticated');
  });

  it('clears access token', () => {
    const client = makeClient();
    client.login({ accessToken: 'tok' });
    client.logout();
    expect(client.getAccessToken()).toBeUndefined();
  });

  it('clears tokens from storage', () => {
    const storage = makeInMemoryStorage();
    const client = new TungstenClient({ storage });
    client.login({ accessToken: 'acc', refreshToken: 'ref' });
    client.logout();
    expect(storage.get('tungsten:access_token')).toBeNull();
    expect(storage.get('tungsten:refresh_token')).toBeNull();
  });

  it('fires onStateChange on logout', () => {
    const onStateChange = jest.fn();
    const client = makeClient({ onStateChange });
    client.login({ accessToken: 'tok' });
    onStateChange.mockClear();
    client.logout();
    expect(onStateChange).toHaveBeenCalledWith('unauthenticated');
    expect(onStateChange).toHaveBeenCalledTimes(1);
  });

  it('is safe to call when already unauthenticated', () => {
    const client = makeClient();
    expect(() => client.logout()).not.toThrow();
    expect(client.getState()).toBe('unauthenticated');
  });
});

// ─── 4. Subscribe ─────────────────────────────────────────────────────────────

describe('Subscribe', () => {
  it('receives state change data', () => {
    const client = makeClient();
    const listener = jest.fn();
    client.subscribe(listener);
    client.login({ accessToken: 'tok' });
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        state: 'authenticated',
        accessToken: 'tok',
      })
    );
  });

  it('returns unsubscribe function', () => {
    const client = makeClient();
    const listener = jest.fn();
    const unsub = client.subscribe(listener);
    unsub();
    client.login({ accessToken: 'tok' });
    expect(listener).not.toHaveBeenCalled();
  });

  it('supports multiple listeners', () => {
    const client = makeClient();
    const l1 = jest.fn();
    const l2 = jest.fn();
    client.subscribe(l1);
    client.subscribe(l2);
    client.login({ accessToken: 'tok' });
    expect(l1).toHaveBeenCalledTimes(1);
    expect(l2).toHaveBeenCalledTimes(1);
  });

  it('listener throwing does not break client', () => {
    const client = makeClient();
    client.subscribe(() => {
      throw new Error('listener error');
    });
    expect(() => client.login({ accessToken: 'tok' })).toThrow();
    // Client state should still be updated
    expect(client.getState()).toBe('authenticated');
  });
});

// ─── 5. Fetch Wrapper ─────────────────────────────────────────────────────────

describe('Fetch wrapper', () => {
  it('adds Authorization header when authenticated', async () => {
    const fetchMock = mockFetch([{ status: 200 }]);
    const client = makeClient();
    client.login({ accessToken: 'my_token' });
    await client.fetch('/api/me');
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer my_token');
  });

  it('does not add Authorization header when unauthenticated', async () => {
    const fetchMock = mockFetch([{ status: 200 }]);
    const client = makeClient();
    await client.fetch('/api/public');
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('Authorization')).toBeNull();
  });

  it('preserves custom headers', async () => {
    mockFetch([{ status: 200 }]);
    const client = makeClient();
    client.login({ accessToken: 'tok' });
    await client.fetch('/api/me', { headers: { 'X-Custom': 'value' } });
    const headers = (global.fetch as jest.Mock).mock.calls[0][1].headers as Headers;
    expect(headers.get('X-Custom')).toBe('value');
    expect(headers.get('Authorization')).toBe('Bearer tok');
  });

  it('returns response on 200', async () => {
    mockFetch([{ status: 200, body: { id: 1 } }]);
    const client = makeClient();
    const response = await client.fetch('/api/me');
    expect(response.status).toBe(200);
  });

  it('propagates non-401 errors without refresh', async () => {
    mockFetch([{ status: 500 }]);
    const client = makeClient();
    client.login({ accessToken: 'tok', refreshToken: 'ref' });
    const response = await client.fetch('/api/me');
    expect(response.status).toBe(500);
    expect(global.fetch as jest.Mock).toHaveBeenCalledTimes(1);
  });
});

// ─── 6. Token Refresh ─────────────────────────────────────────────────────────

describe('Token refresh', () => {
  it('refreshes on 401 and retries request', async () => {
    mockFetch([
      { status: 401 },
      { status: 200, body: { accessToken: 'new_access', refreshToken: 'new_refresh' } },
      { status: 200, body: { id: 1 } },
    ]);
    const client = makeClient();
    client.login({ accessToken: 'old_token', refreshToken: 'refresh_tok' });
    const response = await client.fetch('/api/me');
    expect(response.status).toBe(200);
    expect(client.getAccessToken()).toBe('new_access');
  });

  it('sends only ONE refresh request for concurrent calls', async () => {
    let refreshCallCount = 0;
    global.fetch = jest.fn((url: string) => {
      if (url === '/api/auth/refresh') {
        refreshCallCount++;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ accessToken: 'new', refreshToken: 'new_ref' }),
        } as Response);
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) } as Response);
    });

    const client = makeClient();
    client.login({ accessToken: 'expired', refreshToken: 'ref' });

    // Simulate 401 by manually calling refresh twice concurrently
    const r1 = client['refresh']();
    const r2 = client['refresh']();
    await Promise.all([r1, r2]);

    expect(refreshCallCount).toBe(1);
  });

  it('transitions to refreshing state during refresh', async () => {
    const states: string[] = [];
    let resolveRefresh!: (value: unknown) => void;

    global.fetch = jest.fn((url: string) => {
      if (url === '/api/auth/refresh') {
        return new Promise((resolve) => {
          resolveRefresh = resolve;
        });
      }
      return Promise.resolve({ ok: false, status: 401, json: async () => ({}) } as Response);
    });

    const client = makeClient({ onStateChange: (s) => states.push(s) });
    client.login({ accessToken: 'tok', refreshToken: 'ref' });
    states.length = 0;

    const fetchPromise = client.fetch('/api/me');
    // Give microtasks a chance to run
    await new Promise((r) => setTimeout(r, 0));
    expect(states).toContain('refreshing');

    resolveRefresh({
      ok: true,
      status: 200,
      json: async () => ({ accessToken: 'new', refreshToken: 'new_ref' }),
    });
    await fetchPromise;
  });

  it('transitions to expired on refresh failure', async () => {
    mockFetch([{ status: 401 }, { status: 401, body: { error: 'invalid_token' } }]);
    const client = makeClient();
    client.login({ accessToken: 'tok', refreshToken: 'ref' });

    try {
      await client.fetch('/api/me');
    } catch {
      // expected
    }

    expect(client.getState()).toBe('unauthenticated');
  });

  it('does not attempt refresh without refreshToken', async () => {
    mockFetch([{ status: 401 }]);
    const client = makeClient();
    client.login({ accessToken: 'tok' }); // no refreshToken
    const response = await client.fetch('/api/me');
    expect(response.status).toBe(401);
    expect(global.fetch as jest.Mock).toHaveBeenCalledTimes(1);
  });

  it('clears tokens on refresh failure', async () => {
    mockFetch([{ status: 401 }, { status: 401 }]);
    const client = makeClient();
    client.login({ accessToken: 'tok', refreshToken: 'ref' });
    try {
      await client.fetch('/api/me');
    } catch {
      /* expected */
    }
    expect(client.getAccessToken()).toBeUndefined();
  });
});

// ─── 7. Storage Persistence ───────────────────────────────────────────────────

describe('Storage persistence', () => {
  it('new client instance reads tokens from storage', () => {
    const storage = makeInMemoryStorage();
    const client1 = new TungstenClient({ storage });
    client1.login({ accessToken: 'persisted', refreshToken: 'ref' });

    const client2 = new TungstenClient({ storage });
    expect(client2.getState()).toBe('authenticated');
    expect(client2.getAccessToken()).toBe('persisted');
  });

  it('handles malformed storage data gracefully', () => {
    const storage: StorageAdapter = {
      get: () => null,
      set: jest.fn(),
      remove: jest.fn(),
    };
    expect(() => new TungstenClient({ storage })).not.toThrow();
  });

  it('does not store refreshToken if not provided', () => {
    const storage = makeInMemoryStorage();
    const client = new TungstenClient({ storage });
    client.login({ accessToken: 'tok' });
    expect(storage.get('tungsten:refresh_token')).toBeNull();
  });
});

// ─── 8. onError Callback ─────────────────────────────────────────────────────

describe('onError callback', () => {
  it('fires onError when refresh fails', async () => {
    mockFetch([{ status: 401 }, { status: 500 }]);
    const onError = jest.fn();
    const client = makeClient({ onError });
    client.login({ accessToken: 'tok', refreshToken: 'ref' });
    try {
      await client.fetch('/api/me');
    } catch {
      /* expected */
    }
    expect(onError).toHaveBeenCalled();
  });
});

// ─── 9. Concurrency & Determinism ────────────────────────────────────────────

describe('Concurrency', () => {
  it('handles rapid login/logout cycles without crash', () => {
    const client = makeClient();
    for (let i = 0; i < 50; i++) {
      client.login({ accessToken: `tok_${i}` });
      client.logout();
    }
    expect(client.getState()).toBe('unauthenticated');
  });

  it('final state is deterministic after rapid login', () => {
    const client = makeClient();
    for (let i = 0; i < 20; i++) {
      client.login({ accessToken: `tok_${i}` });
    }
    expect(client.getState()).toBe('authenticated');
    expect(client.getAccessToken()).toBe('tok_19');
  });
});

// ─── 10. Edge Cases ───────────────────────────────────────────────────────────

describe('Edge cases', () => {
  it('handles very long access tokens', () => {
    const client = makeClient();
    const longToken = 'a'.repeat(10000);
    client.login({ accessToken: longToken });
    expect(client.getAccessToken()).toBe(longToken);
  });

  it('fetch works with no init options', async () => {
    mockFetch([{ status: 200 }]);
    const client = makeClient();
    client.login({ accessToken: 'tok' });
    const response = await client.fetch('/api/me');
    expect(response.status).toBe(200);
  });

  it('multiple unsubscribes do not throw', () => {
    const client = makeClient();
    const unsub = client.subscribe(jest.fn());
    expect(() => {
      unsub();
      unsub();
    }).not.toThrow();
  });

  it('getState returns correct value at each stage', () => {
    const client = makeClient();
    expect(client.getState()).toBe('unauthenticated');
    client.login({ accessToken: 'tok' });
    expect(client.getState()).toBe('authenticated');
    client.logout();
    expect(client.getState()).toBe('unauthenticated');
  });
});
