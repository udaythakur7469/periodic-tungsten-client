# Changelog — @periodic/tungsten-client

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [1.0.0] — 2025-01-01

### Added

- `TungstenClient` class — main entry point for browser authentication
- Deterministic auth state machine with six states: `unauthenticated`, `authenticating`, `authenticated`, `refreshing`, `expired`, `error`
- Automatic token refresh — proactive refresh `refreshThresholdMs` before expiry
- Race protection — concurrent refresh requests are coalesced into a single in-flight Promise
- `client.fetch()` — authenticated fetch wrapper with automatic `Authorization` header injection
- Request queuing — requests sent during a refresh wait for the refresh to complete
- Multi-tab synchronization — logout in one tab propagates to all open tabs via `storage` events
- `StorageAdapter` interface — swap `localStorage`, `sessionStorage`, or custom storage
- Typed event system — `client.on('stateChange', handler)` returns an unsubscribe function
- `client.getState()` — synchronous snapshot of current auth state
- Full TypeScript support — `AuthState`, `AuthTokens`, `AuthStateData`, `StorageAdapter`, `TungstenClientOptions`
- Zero runtime dependencies
- ESM + CJS dual build output
- `jest-environment-jsdom` test suite with >80% coverage

[Unreleased]: https://github.com/udaythakur7469/periodic-tungsten-client/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/udaythakur7469/periodic-tungsten-client/releases/tag/v1.0.0