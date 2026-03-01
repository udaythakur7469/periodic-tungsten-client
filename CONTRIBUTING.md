# Contributing — @periodic/tungsten-client

Thank you for your interest in contributing! This document covers everything you need to get started.

---

## Code of Conduct

Be respectful, constructive, and kind. We welcome contributors of all experience levels.

---

## Development Setup

### Prerequisites

- Node.js >= 16.0.0
- npm >= 8.0.0

### Clone and Install

```bash
git clone https://github.com/udaythakur7469/periodic-tungsten-client.git
cd periodic-tungsten-client
npm install
```

### Build

```bash
npm run build
```

### Test

```bash
npm test                # run all tests
npm run test:watch      # watch mode
npm run test:coverage   # with coverage report
```

### Lint and Format

```bash
npm run lint            # check for lint errors
npm run lint:fix        # auto-fix lint errors
npm run format          # format with prettier
npm run format:check    # check formatting without writing
npm run typecheck       # TypeScript type check
```

---

## Pull Request Process

1. **Fork** the repository and create a branch from `main`
2. **Name your branch** descriptively: `fix/refresh-race-condition`, `feat/cookie-storage-adapter`
3. **Write tests** for any new behaviour — coverage should not decrease
4. **Update documentation** — README, CHANGELOG, and any affected `.md` files
5. **Run the full suite** before opening a PR: `npm run format && npm run build && npm test`
6. **Open a PR** with a clear description of what changed and why

---

## Coding Standards

- **TypeScript strict mode** — no `any`, no `@ts-ignore` without comment
- **No runtime dependencies** — the library must stay zero-dependency
- **No browser globals at module load time** — `localStorage`, `window`, etc. must be accessed lazily
- **Timing-safe** — any comparison of secret material must use constant-time comparison
- **Tests for state machine transitions** — every valid and invalid transition should be tested
- **Pure functions where possible** — side effects belong in the engine classes, not the state machine

---

## Architecture Principles

- The **state machine** (`stateMachine.ts`) must remain a pure function — no I/O, no side effects
- The **refresh engine** must coalesce concurrent refresh requests — never send two at once
- The **fetch wrapper** must queue requests while a refresh is in progress — never send with an expired token
- The **tab sync** module must only use passive `storage` event listeners — no polling

---

## Reporting Bugs

Please open an issue on [GitHub Issues](https://github.com/udaythakur7469/periodic-tungsten-client/issues) with:

- A minimal reproduction
- Expected behaviour
- Actual behaviour
- Node.js and browser version

---

## Changelog

All notable changes go in [CHANGELOG.md](CHANGELOG.md) under `[Unreleased]`. Follow the [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format.