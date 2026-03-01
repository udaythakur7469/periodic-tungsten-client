# Installation — @periodic/tungsten-client

---

## Requirements

- Node.js >= 16.0.0
- TypeScript >= 5.0 (for development)
- A modern browser environment (Chrome 80+, Firefox 75+, Safari 13.1+, Edge 80+)

`@periodic/tungsten-client` has **zero runtime dependencies**. It uses only native browser APIs (`fetch`, `localStorage`, `storage` events) and native Node.js `crypto` for token parsing.

---

## npm

```bash
npm install @periodic/tungsten-client
```

## yarn

```bash
yarn add @periodic/tungsten-client
```

## pnpm

```bash
pnpm add @periodic/tungsten-client
```

---

## Module Formats

The package ships both ESM and CJS builds:

```json
{
  "exports": {
    ".": {
      "import": "./dist/index.mjs",   // ESM — for bundlers and native ESM
      "require": "./dist/index.js",   // CJS — for Node.js require()
      "types": "./dist/index.d.ts"
    }
  }
}
```

It works out of the box with Vite, webpack, Rollup, esbuild, Next.js, and any other modern bundler.

---

## TypeScript

No additional type packages are required. TypeScript definitions are bundled:

```typescript
import { TungstenClient } from '@periodic/tungsten-client';
import type { AuthStateData, AuthTokens, StorageAdapter } from '@periodic/tungsten-client';
```

Your `tsconfig.json` should include:

```json
{
  "compilerOptions": {
    "moduleResolution": "bundler",  // or "node16" / "nodenext"
    "strict": true
  }
}
```

---

## Browser Compatibility

| Feature | Requirement |
|---------|------------|
| `fetch` | Chrome 42+, Firefox 39+, Safari 10.1+, Edge 14+ |
| `localStorage` | All modern browsers |
| `storage` events (tab sync) | All modern browsers |
| `crypto.subtle` (JWT parsing) | Chrome 37+, Firefox 34+, Safari 10.1+, Edge 12+ |

If you need to support older browsers, provide a `fetch` polyfill and a `crypto` polyfill.

---

## Next Steps

- [Quick Start](QUICKSTART.md) — get running in 5 minutes
- [Setup Guide](SETUP.md) — framework-specific configuration