# Architecture

## Goals

Cart State Engine demonstrates a small system with explicit dependency boundaries. Core rules remain deterministic and testable. Infrastructure failures stay outside domain code.

## Layers

### Domain

`src/domain` owns cart types, policy validation, actions, totals, and money formatting.

Properties:

- Pure state transitions.
- Immutable return values.
- Integer minor-unit prices.
- No storage, framework, network, or clock dependency.
- Reference equality preserved for no-op actions.

### Persistence

`src/persistence` owns snapshot encoding and decoding through a minimal key-value storage port.

Properties:

- Explicit snapshot version.
- Unknown JSON validated before domain entry.
- Invalid lines discarded independently when possible.
- Unsupported versions rejected safely.
- Storage exceptions converted into status results.
- Currency mismatch rejected.

### Store

`src/store` coordinates the reducer, repository, and subscriptions.

Properties:

- State readable without framework bindings.
- Listeners notified only after real state changes.
- In-memory updates survive persistence failures.
- Reload behavior explicit and testable.

### Adapters

`src/adapters` provides infrastructure implementations. `MemoryStorage` supports tests, server-side use, and examples. Browser `localStorage` already satisfies the same structural contract.

## Data flow

```mermaid
sequenceDiagram
    participant App as Application
    participant Store as Cart Store
    participant Domain as Domain Reducer
    participant Repo as Repository
    participant Storage as Key-value Storage

    App->>Store: dispatch(item/add)
    Store->>Domain: reduce(current, action, policy)
    Domain-->>Store: next immutable state
    Store->>Repo: save(next state)
    Repo->>Storage: setItem(versioned JSON)
    Storage-->>Repo: success or exception
    Repo-->>Store: saved or storage_error
    Store-->>App: notify(next state)
```

## Trust boundaries

Inputs from application code are validated by domain constructors and reducer paths. Persisted data is less trusted: users, browser extensions, old application versions, or manual edits can change it. Decoder performs structural validation, applies current policies, and returns diagnostics.

Storage failure does not roll back valid in-memory state. Application can inspect `getLastSaveStatus()` and decide how to communicate degraded persistence.

## Extension points

- Async persistence can be added behind a separate repository interface without making current domain functions asynchronous.
- React, Vue, or Svelte bindings can subscribe to the framework-agnostic store.
- Snapshot migrations can be introduced when version 2 exists.
- Server reconciliation should remain an application concern because catalog prices and inventory require authoritative data.
