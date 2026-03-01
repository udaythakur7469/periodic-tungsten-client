# Quick Start — @periodic/tungsten-client

Get authentication working in under 5 minutes.

---

## 1. Install

```bash
npm install @periodic/tungsten-client
```

---

## 2. Create a Client

```typescript
import { TungstenClient } from '@periodic/tungsten-client';

export const authClient = new TungstenClient({
  refreshEndpoint: '/api/auth/refresh',
});
```

That's the minimum. The client defaults to `localStorage` for token storage and refreshes tokens 60 seconds before expiry.

---

## 3. Login

Call `client.login()` after your login request succeeds:

```typescript
async function handleLogin(email: string, password: string) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) throw new Error('Login failed');

  const { accessToken, refreshToken } = await res.json();
  authClient.login({ accessToken, refreshToken });
}
```

---

## 4. Make Authenticated Requests

Use `client.fetch()` instead of `fetch()` — the access token is injected automatically:

```typescript
// Before
const res = await fetch('/api/orders', {
  headers: { Authorization: `Bearer ${token}` },
});

// After
const res = await authClient.fetch('/api/orders');
```

Token refresh happens transparently. If the token is about to expire, it's refreshed first. If two requests fire at the same time during a refresh, they both wait — no race condition.

---

## 5. React to State Changes

```typescript
authClient.on('stateChange', (state) => {
  switch (state.status) {
    case 'authenticated':
      showApp();
      break;
    case 'unauthenticated':
      showLoginPage();
      break;
    case 'expired':
      showSessionExpiredModal();
      break;
  }
});
```

Or use the shorthand in the constructor:

```typescript
const client = new TungstenClient({
  refreshEndpoint: '/api/auth/refresh',
  onStateChange: (state) => updateUIState(state),
});
```

---

## 6. Logout

```typescript
authClient.logout();
// Clears tokens, transitions to unauthenticated, notifies other open tabs
```

---

## Next Steps

- [Full README](README.md) — all options, patterns, and API reference
- [Setup Guide](SETUP.md) — framework-specific setup (React, Vue, vanilla)
- [Examples](examples/) — runnable code examples