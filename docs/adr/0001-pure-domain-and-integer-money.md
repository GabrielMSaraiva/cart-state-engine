# ADR 0001: Pure domain and integer money

- Status: Accepted
- Date: 2026-08-19

## Context

Cart calculations often mix view state, browser APIs, and floating-point prices. This makes transitions difficult to reproduce and can introduce rounding errors.

## Decision

Represent prices in integer minor units. Implement state transitions as pure functions that receive state, action, and policy, then return a new state or the original reference for a no-op.

## Consequences

- Tests need no browser environment.
- Totals remain deterministic.
- Consumers must convert catalog prices before dispatching actions.
- Currency-specific decimal rules remain outside the calculation core.
- Unsafe integer totals fail explicitly instead of silently losing precision.
