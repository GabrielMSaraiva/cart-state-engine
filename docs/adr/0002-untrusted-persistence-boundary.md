# ADR 0002: Treat persistence as untrusted input

- Status: Accepted
- Date: 2026-08-19

## Context

Browser storage can contain malformed JSON, stale versions, manually edited values, or data created under older business rules. TypeScript types disappear at runtime.

## Decision

Decode snapshots from `unknown`. Validate version, currency, line structure, product fields, quantity, and current policy before creating domain state. Preserve valid lines where safe. Return load diagnostics instead of throwing for recoverable storage problems.

## Consequences

- Corrupt data cannot enter trusted cart state directly.
- Consumers can distinguish empty, corrupt, unsupported, and unavailable storage.
- Partial recovery avoids discarding an entire cart because one line is invalid.
- Future snapshot versions require explicit migration or rejection.
